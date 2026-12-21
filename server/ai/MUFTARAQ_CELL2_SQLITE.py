# CELL 2: UNIFIED HYBRID RETRIEVER
# Requires successful Cell 1. No writes, document embeddings, or paid APIs.

import time
import numpy as np
from collections import Counter, defaultdict

RETR = {
    "dense_k_each": 25, "bm25_k_each": 25, "final_k": 8,
    "rrf_k": 60, "max_context_chars": 16000, "max_chunk_chars": 2200
}

# 1. Read the in-memory data already loaded and validated in Cell 1.
def load_retrieval_store():
    store = {}
    for collection in ALL_COLLECTIONS:
        rows = INDEX_RECORDS[collection]
        vectors = PRECOMPUTED_VECTORS[collection]
        if len(rows) != len(vectors) or {r["id"] for r in rows} != set(vectors):
            raise RuntimeError(f"Vector/document mismatch: {collection}")
        store[collection] = [
            {
                "id": r["id"], "collection": collection,
                "parent_id": r["metadata"].get("parent_id", r["id"]),
                "text": r["document"],
                "source_ref": r["metadata"].get("source_ref"),
                "doc_type": r["metadata"].get("doc_type"),
                "data_type": r["metadata"].get("data_type"),
                "metadata": r["metadata"].copy(),
                "embedding": vectors[r["id"]]
            } for r in rows
        ]
    return store

RETRIEVAL_STORE = load_retrieval_store()

# 2. Collection selection: scope supplied by caller, never inferred here.
def resolve_collections(collections=None):
    if collections is None:
        return ALL_COLLECTIONS.copy()
    if isinstance(collections, str):
        collections = [collections]
    names = list(dict.fromkeys(COLLECTIONS.get(c, c) for c in collections))
    if not names or any(c not in ALL_COLLECTIONS for c in names):
        raise ValueError(f"Unknown or empty retrieval scope: {names}")
    return names

def joined(value):
    if isinstance(value, (list, tuple)):
        return "، ".join(str(v) for v in value if v is not None)
    return "" if value is None else str(value)

def as_document(pairs):
    return "\n".join(f"{label}: {joined(value)}"
                     for label, value in pairs if joined(value).strip())

def enrich_expert_record(record, available_only=False):
    profile = permitted_demo_profile(record["id"])
    if profile is None or (available_only and not profile["can_invite"]):
        return None
    profile_text = as_document([
        ("الاسم المسموح", profile["name"]),
        ("المسمى المهني", profile["title"]),
        ("المؤهل العلمي", profile["qualification"]),
        ("التخصصات", profile["specialties"]),
        ("الجهة", profile["organization"]),
        ("سنوات الخبرة", profile["years"]),
        ("التفرغ", profile["availability"]),
        ("إمكانية الدعوة", profile["can_invite"])
    ])
    return {**record, "text": record["text"] + "\n" + profile_text,
            "profile": profile}

def collect_candidates(collections, available_only=False):
    result = []
    for c in collections:
        for record in RETRIEVAL_STORE[c]:
            r = (enrich_expert_record(record, available_only)
                 if c == COLLECTIONS["experts"] else record.copy())
            if r is not None:
                result.append(r)
    return result

# 3. Exact dense cosine similarity. Embed the question once.
def dense_retrieve(query, records, top_k=25, query_vector=None):
    if not records:
        return []
    if query_vector is None:
        query_vector = encode_texts([query], kind="query")[0]
    q = np.asarray(query_vector, dtype=np.float32)
    matrix = np.stack([r["embedding"] for r in records])
    norm = np.linalg.norm(q)
    if q.shape != (EMBED_DIM,) or not np.isfinite(q).all() or norm == 0:
        raise ValueError("Invalid query vector")
    scores = np.clip((matrix @ (q / norm)) /
                     np.linalg.norm(matrix, axis=1), -1, 1)
    order = np.argsort(-scores, kind="stable")[:top_k]
    return [{**records[i], "cosine_similarity": float(scores[i]),
             "distance": float(1 - scores[i])} for i in order]

# 4. BM25 lexical retrieval, with positive IDF.
STOPWORDS = set(bm25_tokens(
    "من في عن على الى مع هو هي هذا هذه التي الذي انا ابغى ابغي "
    "اريد احتاج ممكن ابي ابحث هل ما كيف وش ايش "
    "the a an of in to for and is about"
))

def retrieval_tokens(text):
    return [t for t in bm25_tokens(text) if t not in STOPWORDS]

def sparse_retrieve(query, records, top_k=25):
    terms = set(retrieval_tokens(query))
    if not records or not terms:
        return []
    corpus = [Counter(retrieval_tokens(r["text"])) for r in records]
    lengths = np.array([sum(c.values()) for c in corpus], dtype=float)
    avgdl = float(lengths.mean())
    if avgdl == 0:
        return []
    n, k1, b = len(corpus), 1.5, 0.75
    scores = np.zeros(n, dtype=float)
    for term in sorted(terms):
        freq = np.array([c[term] for c in corpus], dtype=float)
        df = np.count_nonzero(freq)
        if df == 0:
            continue
        idf = np.log1p((n - df + 0.5) / (df + 0.5))
        scores += idf * freq * (k1 + 1) / (
            freq + k1 * (1 - b + b * lengths / avgdl)
        )
    ranked = sorted(np.flatnonzero(scores > 0),
                    key=lambda i: (-scores[i], records[i]["id"]))[:top_k]
    return [{**records[i], "bm25": float(scores[i])} for i in ranked]

# 5. Reciprocal rank fusion; preserve both retrieval scores.
def rrf_fuse(rank_lists, final_k=8):
    scores, merged = defaultdict(float), {}
    for ranked in rank_lists:
        for rank, hit in enumerate(ranked, 1):
            key = (hit["collection"], hit["id"])
            scores[key] += 1 / (RETR["rrf_k"] + rank)
            merged[key] = {**merged.get(key, {}), **hit}
    ordered = sorted(scores, key=lambda key: (-scores[key], key))[:final_k]
    results = []
    for key in ordered:
        hit = {**merged[key], "rrf_score": float(scores[key])}
        hit.pop("embedding", None)
        results.append(hit)
    return results

# 6. Evidence context with IDs, sources and provenance.
def build_context(hits):
    blocks, used = [], 0
    for hit in hits:
        content = cap_chars(hit["text"], RETR["max_chunk_chars"])
        text = (f"[{hit['id']}] [{hit['data_type']}]\n{content}\n"
                f"المصدر: {hit['source_ref'] or 'غير متوفر'}")
        cost = len(text) + (2 if blocks else 0)
        if used + cost > RETR["max_context_chars"]:
            break
        blocks.append({k: hit[k] for k in
                       ("id", "collection", "data_type", "source_ref")}
                      | {"text": text})
        used += cost
    return blocks

# 7. Main retrieval interface used by Cell 3.
def retrieve_final(query, mode="global", use_bm25=True,
                   collections=None, top_k=None, available_only=False):
    started = time.perf_counter()
    query = normalize_text(query)
    if not query:
        raise ValueError("Empty retrieval query")
    k = int(RETR["final_k"] if top_k is None else top_k)
    if k <= 0:
        raise ValueError("top_k must be positive")
    selected = resolve_collections(collections)
    records = collect_candidates(selected, available_only)
    dense = dense_retrieve(query, records, max(k, RETR["dense_k_each"]))
    sparse = (sparse_retrieve(query, records, max(k, RETR["bm25_k_each"]))
              if use_bm25 else [])
    hits = rrf_fuse([dense, sparse], k)
    blocks = build_context(hits)
    scope = "GLOBAL" if collections is None else "SCOPED"
    return {
        "query": query,
        "variant": "hybrid_rrf" if use_bm25 else "dense_only",
        "mode": mode,
        "route_mode": scope,
        "route_candidates": selected,
        "route": {"mode": scope, "candidates": selected,
                  "meta": {"selection": "explicit_scope" if collections is not None else "all_collections"}},
        "chunk_hits": hits,
        "context_blocks": blocks,
        "context_text": "\n\n".join(b["text"] for b in blocks),
        "sources": list(dict.fromkeys(b["source_ref"] for b in blocks if b["source_ref"])),
        "retrieval_time": round(time.perf_counter() - started, 3),
        "confidence": {"status": "uncalibrated", "answerable": None,
                       "retrieval_has_candidates": bool(hits)},
        "debug": {"candidate_documents": len(records), "dense_hits": len(dense),
                  "bm25_hits": len(sparse), "final_hits": len(hits)},
        "warnings": []
    }

# 8. Scope-specific retrieval tools.
def search_archive(query, top_k=5):
    return retrieve_final(query, collections="archive", top_k=top_k)

def search_podcasts(query, top_k=5):
    return retrieve_final(query, collections="podcasts", top_k=top_k)

def search_experts(query, top_k=5, available_only=False):
    result = retrieve_final(query, collections="experts", top_k=top_k,
                            available_only=available_only)
    result["profiles"] = [h["profile"] for h in result["chunk_hits"] if h.get("profile")]
    return result

# 9. Diagnostic display.
def test_retrieval(query, collections=None, top_k=5, available_only=False):
    result = retrieve_final(query, collections=collections, top_k=top_k,
                            available_only=available_only)
    print("=" * 65, "\nQUERY:", query)
    print("Scope:", result["route_candidates"])
    print("Method:", result["variant"], "| Seconds:", result["retrieval_time"])
    for i, h in enumerate(result["chunk_hits"], 1):
        print(f"\n{i}. {h['id']} | {h['data_type']}")
        print("Cosine:", safe_round(h.get("cosine_similarity")),
              "| BM25:", safe_round(h.get("bm25")),
              "| RRF:", safe_round(h.get("rrf_score")))
        print(h["text"])
        print("Source:", h["source_ref"])
    return result

print("=" * 65)
print("MUFTARAQ AI — HYBRID RETRIEVER")
for name, records in RETRIEVAL_STORE.items():
    print(f"{name}: {len(records)} records")
print("Total:", sum(map(len, RETRIEVAL_STORE.values())))
print("Dense + BM25 + RRF: Ready")
print("New document embeddings: DISABLED | Paid API calls: 0")
print("✅ Cell 2 — Retriever Ready")

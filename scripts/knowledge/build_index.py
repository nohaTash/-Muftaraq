"""Build MUFTARAQ's knowledge index from real transcripts (local, offline, deterministic).

Reads   knowledge/episodes/*/meta.json (+ the transcript each one points to)
Writes  src/data/knowledge/index.json    passages (verbatim transcript text + exact timings), concepts, relations
        src/data/knowledge/catalog.json  catalog records for ingested episodes (meta.catalog == "ingested")

Method (recorded inside the index so the app can show it):
  passages   consecutive Whisper cues merged into ~20–45 s windows; text is never rewritten
  concepts   Arabic-normalised unigrams/bigrams, corpus TF-IDF, kept when they recur
  similarity sentence embeddings, paraphrase-multilingual-MiniLM-L12-v2 (fastembed / ONNX)
  relation   multilingual NLI, mDeBERTa-v3-base-xnli (ONNX int8), both directions
             contradiction → "different" · entailment → "similar" · neutral + new concepts → "complementary"
Every relation is automatic and unreviewed; the explanation is assembled only from measured evidence.

Usage: .venv-knowledge/Scripts/python.exe -I scripts/knowledge/build_index.py
"""

import json
import math
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import onnxruntime as ort
from fastembed import TextEmbedding
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parents[2]
EPISODES = ROOT / "knowledge" / "episodes"
OUT = ROOT / "src" / "data" / "knowledge"          # catalog.json (small, bundled)
PUBLIC_OUT = ROOT / "public" / "knowledge"          # index.json (fetched on demand, cacheable)

EMBED_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
NLI_REPO = "MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7"
NLI_FILE = "onnx/model_quantized.onnx"

PASSAGE_MIN_MS, PASSAGE_MAX_MS = 20_000, 45_000
SIM_MIN = 0.60          # centred passage similarity required before any relation is considered
PER_PASSAGE = 2         # best partners kept per passage and other episode
CUE_MIN_WORDS = 4       # sentences shorter than this are not used as evidence
CUE_SIM_MIN = 0.60      # centred similarity of the two evidence sentences (complementary)
CONTRA_MIN = 0.50       # NLI contradiction probability → different viewpoint
ENTAIL_MIN = 0.50       # NLI entailment probability → similar idea
NEW_CONCEPTS_MIN = 1    # complementary needs the partner to add at least one concept

# ---------------------------------------------------------------- Arabic text
DIACRITICS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭ]")
NON_WORD = re.compile(r"[^ء-ي0-9a-zA-Z\s]")
STOP = set("""
كتير كثير فعلا فعلًا شاء الله الحمد والشكر لله واحدة وحده وحدة الفين ألفين تلاتة تلات اربعة خمسة ستة سبعة تمانية تسعة عشرة مرة مرتين
مكان طريق ارض أرض على علي شوية طبعا أكيد اكيد تمام كويس كويسة جدا خالص برضو يمكن احنا انتو انتم انتي بتاع اهو أهو اهي ماشي بالظبط
حاجة حاجه نقطة نقطه الشباب الناس ناس وقت الوقت دلوقت النهارده بعدين كمان زيادة اكتر أكتر اقل أقل بيكون بتكون هيكون عامة عموما
سؤال اسأل بسألك اقول قلت قالوا قولي اتكلم نتكلم بتكلم تكلمنا شكرا شكرًا اهلا أهلا وسهلا مرحبا السلام عليكم ورحمة يا سيف حسن
الاول الأول التاني الثاني التالت الأخير اخير بقيت بقى بدأت بدأ ابتديت عملت بعمل نعمل يعمل اعمل بقول بيقول بتقول عارف عارفين

في من على الى إلى عن مع ان أن إن او أو ثم لا لم لن ما ماذا متى هل كل كان كانت يكون تكون هو هي هم هن انا أنا احنا إحنا نحن انت أنت انتي
هذا هذه ذلك تلك هنا هناك اللي الذي التي الذين ده دي دا دول كده كدا يعني بقى بقي برضه برضو طيب اه آه ايوه لا ايه إيه ليه ازاي إزاي فين امتى
عشان علشان لان لأن لكن بس كمان ايضا أيضا جدا حاجة حاجه حاجات شوية شويه حد ممكن لازم بعد قبل عند لما لو حتى كده يا وال وفي ومن وعلى
مش مثلا مثل زي يعني كمان اول أول تاني ثاني وانا وهو ولكن فيها فيه منها منه عليها عليه بيها بيه ليها ليه لها له لهم بها به بين تحت فوق
كنت كانوا بيكون هيكون عايز عايزين اقول أقول بقول قال قالت نقول تقول يقول الحاجة الحاجات الناس واحد واحدة اتنين دلوقتي النهارده سنة سنين
بتاع بتاعة بتاعت بتاعي بتاعنا اللى انه أنه انها أنها اننا أننا انهم أنهم وده ودي ودا فده فدي يبقى تبقى نبقى هنا كذا
""".split())


def normalize(text: str) -> str:
    text = DIACRITICS.sub("", text).replace("ـ", "")
    text = re.sub("[إأآا]", "ا", text)
    text = text.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return re.sub(r"\s+", " ", NON_WORD.sub(" ", text)).strip()


def terms(text: str):
    words = [w for w in normalize(text).split() if len(w) >= 3 and w not in STOP and not w.isdigit()]
    out = list(words)
    out += [f"{a} {b}" for a, b in zip(words, words[1:])]
    return out


# ---------------------------------------------------------------- inputs
PENDING = []  # metas whose transcript is not ready yet


def load_episodes():
    episodes = []
    for meta_path in sorted(EPISODES.glob("*/meta.json")):
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        transcript_path = (meta_path.parent / meta["transcript"]).resolve()
        if not transcript_path.is_file():
            # Still transcribing: playable in the catalog now, joins the knowledge index once transcribed.
            PENDING.append(meta)
            print(f"  {meta['contentId']}: transcript not ready — catalog only", flush=True)
            continue
        transcript = json.loads(transcript_path.read_text(encoding="utf-8"))
        # Azure-corrected wording (scripts/knowledge/azure_enrich.py --correct) replaces the raw text when it is
        # for this same, finished transcript: same cues and timings, fixed words and punctuation.
        corrected_path = meta_path.parent / "transcript.corrected.json"
        if corrected_path.is_file() and transcript.get("status") == "automatic-unreviewed":
            corrected = json.loads(corrected_path.read_text(encoding="utf-8"))
            if corrected.get("sourceSha256") == transcript.get("sourceSha256") and len(corrected["cues"]) == len(transcript["cues"]):
                transcript = corrected
                print(f"  {meta['contentId']}: using the Azure-corrected transcript", flush=True)
        if transcript["contentId"] != meta["contentId"]:
            raise SystemExit(f"{meta_path}: transcript belongs to {transcript['contentId']}")
        episodes.append((meta, transcript, transcript_path))
    if len(episodes) < 1:
        raise SystemExit("no episodes in knowledge/episodes")
    return episodes


def build_passages(meta, transcript):
    passages, buf = [], []

    def flush():
        if not buf:
            return
        n = len(passages) + 1
        passages.append({
            "id": f"{meta['contentId']}:p{n:03}",
            "contentId": meta["contentId"],
            "versionId": transcript["sourceVersionId"],
            "startMs": buf[0]["startMs"],
            "endMs": buf[-1]["endMs"],
            "cues": [{"id": c["id"], "startMs": c["startMs"], "endMs": c["endMs"], "text": c["text"], "flagged": bool(c["flags"])} for c in buf],
            "text": " ".join(c["text"] for c in buf),
            "needsReview": any(c["flags"] for c in buf),
        })
        buf.clear()

    for cue in transcript["cues"]:
        if buf and cue["endMs"] - buf[0]["startMs"] > PASSAGE_MAX_MS:
            flush()
        buf.append(cue)
        if buf[-1]["endMs"] - buf[0]["startMs"] >= PASSAGE_MIN_MS and cue["text"].rstrip().endswith(("؟", ".", "!", "?")):
            flush()
    flush()
    return passages


# ---------------------------------------------------------------- concepts
def extract_concepts(passages):
    docs = [Counter(terms(p["text"])) for p in passages]
    df = Counter(t for d in docs for t in d)
    n = len(docs)
    surface = defaultdict(Counter)  # normalised term → original spellings
    for p in passages:
        raw = [w for w in re.sub(r"[^؀-ۿ\w\s]", " ", p["text"]).split()]
        for w in raw:
            surface[normalize(w)][w] += 1
    per_passage = []
    for d in docs:
        scored = [(tf * math.log(n / df[t]) * (1.6 if " " in t else 1.0), t) for t, tf in d.items() if df[t] >= 2 and df[t] <= n * 0.15 and not any(w in STOP for w in t.split())]
        per_passage.append([t for _, t in sorted(scored, reverse=True)[:6]])
    concept_passages = defaultdict(list)
    for p, top in zip(passages, per_passage):
        for t in top:
            concept_passages[t].append(p["id"])
    concepts = {}
    for t, ids in concept_passages.items():
        if len(ids) < 2:
            continue
        label = " ".join(surface[w].most_common(1)[0][0] if surface[w] else w for w in t.split())
        concepts[t] = {"id": "c:" + t.replace(" ", "_"), "label": label, "passageIds": ids}
    for p, top in zip(passages, per_passage):
        p["conceptIds"] = [concepts[t]["id"] for t in top if t in concepts]
    for c in concepts.values():
        c["contentIds"] = sorted({pid.split(":")[0] for pid in c["passageIds"]})
    return sorted(concepts.values(), key=lambda c: (-len(c["contentIds"]), -len(c["passageIds"]), c["label"]))


# ---------------------------------------------------------------- models
class Nli:
    def __init__(self):
        model = hf_hub_download(NLI_REPO, NLI_FILE)
        tok = hf_hub_download(NLI_REPO, "tokenizer.json")
        config = json.loads(Path(hf_hub_download(NLI_REPO, "config.json")).read_text(encoding="utf-8"))
        self.labels = {int(k): v.lower() for k, v in config["id2label"].items()}
        self.tok = Tokenizer.from_file(tok)
        self.tok.enable_truncation(max_length=384)
        self.session = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
        self.inputs = {i.name for i in self.session.get_inputs()}

    def __call__(self, premise, hypothesis):
        enc = self.tok.encode(premise, hypothesis)
        feed = {"input_ids": np.array([enc.ids], dtype=np.int64), "attention_mask": np.array([enc.attention_mask], dtype=np.int64)}
        if "token_type_ids" in self.inputs:
            feed["token_type_ids"] = np.array([enc.type_ids], dtype=np.int64)
        logits = self.session.run(None, feed)[0][0]
        probs = np.exp(logits - logits.max())
        probs /= probs.sum()
        return {self.labels[i]: float(p) for i, p in enumerate(probs)}


PART_MS = 5 * 60_000  # must match neutralSegments() in src/data/knowledge/ingestedCatalog.ts and the seed


def fixed_bounds(meta, transcript):
    """5-minute parts (seed episodes keep these: their ids and boundaries are used elsewhere)."""
    cues = transcript["cues"]
    duration = transcript.get("durationMs") or (cues[-1]["endMs"] if cues else 0)
    return [(f"{meta['contentId']}-S{i + 1}", i * PART_MS, (i + 1) * PART_MS) for i in range(max(1, math.ceil(duration / PART_MS)))]


CH_WINDOW_MS = 30_000            # analysis window
CH_MIN_MS, CH_MAX_MS = 180_000, 720_000
CH_TARGET_MS = 420_000           # ~7 min average chapter


def topic_bounds(meta, transcript, embed_centered):
    """Chapters that follow the conversation: a boundary is placed where the meaning of the speech
    before and after a point is least similar (TextTiling on sentence embeddings), keeping chapters
    between 3 and 12 minutes. Covers only what is transcribed so far."""
    cid, cues = meta["contentId"], transcript["cues"]
    if not cues:
        return []
    through = transcript.get("transcribedThroughMs") or cues[-1]["endMs"]
    windows, buf = [], []
    for c in cues:
        buf.append(c)
        if c["endMs"] - buf[0]["startMs"] >= CH_WINDOW_MS:
            windows.append(buf)
            buf = []
    if buf:
        windows.append(buf)
    starts = [w[0]["startMs"] for w in windows]
    if through < CH_MIN_MS * 2 or len(windows) < 8:
        return [(f"{cid}-T0", 0, through)]
    v = embed_centered([" ".join(c["text"] for c in w) for w in windows])
    k = 4
    score = {}
    for i in range(k, len(windows) - k + 1):
        left, right = v[i - k:i].mean(axis=0), v[i:i + k].mean(axis=0)
        score[i] = float(left @ right / (np.linalg.norm(left) * np.linalg.norm(right) + 1e-9))
    wanted = max(1, round(through / CH_TARGET_MS)) - 1
    chosen = []
    for i in sorted(score, key=score.get):  # least similar first
        t = starts[i]
        if t < CH_MIN_MS or through - t < CH_MIN_MS or any(abs(t - starts[j]) < CH_MIN_MS for j in chosen):
            continue
        chosen.append(i)
        if len(chosen) >= wanted:
            break
    edges = [0] + sorted(starts[i] for i in chosen) + [through]
    # Split anything still longer than the maximum at its weakest internal point.
    bounded = []
    for lo, hi in zip(edges, edges[1:]):
        while hi - lo > CH_MAX_MS:
            inner = [i for i in score if lo + CH_MIN_MS <= starts[i] <= hi - CH_MIN_MS]
            cut = starts[min(inner, key=score.get)] if inner else lo + CH_MAX_MS
            bounded.append((lo, cut))
            lo = cut
        bounded.append((lo, hi))
    return [(f"{cid}-T{lo // 1000}", lo, hi) for lo, hi in bounded]


def chapter_titles(episodes, bounds):
    """A readable title for every part, built from what is actually said in it:
    the part's most distinctive terms (TF-IDF against every other part), plus the first clear
    sentence as a hint. Editorial titles (chapters.editorial.json) replace these. Nothing is generated freely."""
    parts = []
    for meta, transcript, _ in episodes:
        cues = transcript["cues"]
        for segment_id, lo, hi in bounds[meta["contentId"]]:
            inside = [c for c in cues if lo <= c["startMs"] < hi]
            parts.append((segment_id, inside))
    docs = [Counter(terms(" ".join(c["text"] for c in inside))) for _, inside in parts]
    df = Counter(t for d in docs for t in d)
    n = len(docs)
    surface = defaultdict(Counter)
    for _, inside in parts:
        for c in inside:
            for w in re.sub(r"[^\u0600-\u06FF\w\s]", " ", c["text"]).split():
                surface[normalize(w)][w] += 1
    label = lambda t: " ".join(surface[w].most_common(1)[0][0] if surface[w] else w for w in t.split())
    out = {}
    for (segment_id, inside), d in zip(parts, docs):
        scored = sorted(((tf * math.log((n + 1) / df[t]) * (1.5 if " " in t else 1.0), t) for t, tf in d.items() if tf >= 2), reverse=True)
        chosen = []
        for _, t in scored:
            if any(t in c or c in t for c in chosen):
                continue
            chosen.append(t)
            if len(chosen) == 3:
                break
        hint = next((c["text"] for c in inside if not c["flags"] and len(c["text"].split()) >= 6), inside[0]["text"] if inside else "")
        if chosen:
            title = " · ".join(label(t) for t in chosen)
            out[segment_id] = {"title": {"ar": title, "en": title}, "hint": hint, "method": "tf-idf keywords from the automatic transcript"}
    return out


def explain(kind, shared, added, sim, nli_score):
    shared_ar = "، ".join(f"«{c}»" for c in shared[:3]) or "الموضوع نفسه"
    shared_en = ", ".join(f"“{c}”" for c in shared[:3]) or "the same topic"
    added_ar = "، ".join(f"«{c}»" for c in added[:3])
    added_en = ", ".join(f"“{c}”" for c in added[:3])
    if kind == "similar":
        return {
            "ar": f"الفكرتان تتناولان {shared_ar}. التشابه الدلالي {sim:.2f}، وقدّر نموذج الاستدلال أن إحداهما تتضمن معنى الأخرى ({nli_score:.2f}).",
            "en": f"Both ideas deal with {shared_en}. Semantic similarity {sim:.2f}; the inference model judged that one implies the other ({nli_score:.2f}).",
        }
    if kind == "different":
        return {
            "ar": f"الفكرتان تتناولان {shared_ar} (تشابه دلالي {sim:.2f})، لكن نموذج الاستدلال قدّر تعارضًا بين ما يُقال فيهما ({nli_score:.2f}). استمع إلى الاقتباسين للحكم.",
            "en": f"Both ideas deal with {shared_en} (similarity {sim:.2f}), but the inference model judged that what is said conflicts ({nli_score:.2f}). Listen to both quotes to judge.",
        }
    return {
        "ar": f"الفكرتان تتناولان {shared_ar} (تشابه دلالي {sim:.2f})، والثانية تضيف {added_ar} مما لم يرد في الأولى.",
        "en": f"Both ideas deal with {shared_en} (similarity {sim:.2f}); the second adds {added_en}, not present in the first.",
    }


def build(episodes, suffix, include_pending):
    """suffix "" = public files (git); ".local" = everything incl. unconfirmed-rights media (git-ignored)."""
    passages = []
    for meta, transcript, _ in episodes:
        passages += build_passages(meta, transcript)
    concepts = extract_concepts(passages)
    concept_label = {c["id"]: c["label"] for c in concepts}
    by_id = {p["id"]: p for p in passages}
    print(f"{len(episodes)} episodes · {len(passages)} passages · {len(concepts)} concepts", flush=True)

    embedder = TextEmbedding(EMBED_MODEL)

    def embed_centered(texts):
        """Embeddings share a dominant direction (anisotropy) — raw cosine ≈ 0.99 for unrelated
        dialect passages. Subtracting the corpus mean restores meaningful differences."""
        v = np.array(list(embedder.embed(texts)), dtype=np.float32)
        v -= v.mean(axis=0, keepdims=True)
        v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-9
        return v

    vectors = embed_centered([p["text"] for p in passages])
    sims = vectors @ vectors.T
    cue_rows = [(pi, cue) for pi, p in enumerate(passages) for cue in p["cues"] if len(cue["text"].split()) >= CUE_MIN_WORDS]
    cue_vectors = embed_centered([cue["text"] for _, cue in cue_rows])
    cues_of = defaultdict(list)
    for row, (pi, cue) in enumerate(cue_rows):
        cues_of[pi].append((row, cue))

    candidates = {}
    for i, p in enumerate(passages):
        for other in {q["contentId"] for q in passages} - {p["contentId"]}:
            idx = [j for j, q in enumerate(passages) if q["contentId"] == other and set(p["conceptIds"]) & set(q["conceptIds"])]
            for j in sorted(idx, key=lambda j: -sims[i, j])[:PER_PASSAGE]:
                if sims[i, j] >= SIM_MIN:
                    candidates[tuple(sorted((i, j)))] = float(sims[i, j])
    print(f"{len(candidates)} cross-episode candidate pairs (centred similarity ≥ {SIM_MIN}, ≥ 1 shared concept)", flush=True)

    nli = Nli()
    relations, stats, diag = [], Counter(), []
    for (i, j), sim in sorted(candidates.items(), key=lambda kv: -kv[1]):
        a, b = passages[i], passages[j]
        if not cues_of[i] or not cues_of[j]:
            stats["discarded-no-sentences"] += 1
            continue
        # The two closest sentences carry the evidence: NLI is reliable on sentences, not 40 s paragraphs.
        rows_a, rows_b = [r for r, _ in cues_of[i]], [r for r, _ in cues_of[j]]
        cue_sims = cue_vectors[rows_a] @ cue_vectors[rows_b].T
        ia, ib = np.unravel_index(int(np.argmax(cue_sims)), cue_sims.shape)
        cue_a, cue_b, cue_sim = cues_of[i][ia][1], cues_of[j][ib][1], float(cue_sims[ia, ib])
        ab, ba = nli(cue_a["text"], cue_b["text"]), nli(cue_b["text"], cue_a["text"])
        contra = max(ab.get("contradiction", 0), ba.get("contradiction", 0))
        entail = max(ab.get("entailment", 0), ba.get("entailment", 0))
        diag.append((sim, cue_sim, entail, contra))
        shared = [concept_label[c] for c in a["conceptIds"] if c in b["conceptIds"]]
        a_terms, b_terms = set(a["conceptIds"]), set(b["conceptIds"])
        added = [concept_label[c] for c in b["conceptIds"] if c not in a_terms] or [concept_label[c] for c in a["conceptIds"] if c not in b_terms]
        if contra >= CONTRA_MIN and contra > entail:
            kind, score = "different", contra
        elif entail >= ENTAIL_MIN:
            kind, score = "similar", entail
        elif len(added) >= NEW_CONCEPTS_MIN and cue_sim >= CUE_SIM_MIN:
            kind, score = "complementary", sim
        else:
            stats["discarded-weak"] += 1
            continue
        stats[kind] += 1
        relations.append({
            "id": f"r:{a['id']}~{b['id']}",
            "type": kind,
            "a": a["id"],
            "b": b["id"],
            "aCueId": cue_a["id"],
            "bCueId": cue_b["id"],
            "similarity": round(sim, 3),
            "cueSimilarity": round(cue_sim, 3),
            "nli": {"entailment": round(entail, 3), "contradiction": round(contra, 3)},
            "sharedConceptIds": [c for c in a["conceptIds"] if c in b["conceptIds"]],
            "addedConceptIds": [c for c in b["conceptIds"] if c not in a_terms],
            "explanation": explain(kind, shared, added, sim, score),
            "reviewStatus": "automatic-unreviewed",
        })
    print("relations:", dict(stats), flush=True)
    if diag:
        arr = np.array(diag)
        for k, name in enumerate(["passage-sim", "sentence-sim", "entailment", "contradiction"]):
            q = np.percentile(arr[:, k], [0, 25, 50, 75, 90, 100])
            print(f"  {name:14}", " ".join(f"{x:.2f}" for x in q), flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC_OUT.mkdir(parents=True, exist_ok=True)
    index = {
        "schema": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "method": {
            "passages": f"Whisper cues merged into {PASSAGE_MIN_MS // 1000}–{PASSAGE_MAX_MS // 1000} s windows; text verbatim",
            "embeddings": EMBED_MODEL,
            "nli": f"{NLI_REPO} ({NLI_FILE})",
            "centering": "corpus-mean subtracted before cosine (anisotropy correction)",
            "evidence": "closest sentence pair per passage pair; NLI on those sentences, both directions",
            "thresholds": {"similarity": SIM_MIN, "sentenceSimilarity": CUE_SIM_MIN, "contradiction": CONTRA_MIN, "entailment": ENTAIL_MIN, "newConcepts": NEW_CONCEPTS_MIN},
            "reviewStatus": "automatic-unreviewed",
        },
        "episodes": [
            {"contentId": m["contentId"], "versionId": t["sourceVersionId"], "passageCount": sum(p["contentId"] == m["contentId"] for p in passages),
             "transcriptStatus": t["status"], "transcriptModel": t["model"]["repo"],
             **({"transcribedThroughMs": t["transcribedThroughMs"]} if "transcribedThroughMs" in t else {})}
            for m, t, _ in episodes
        ],
        "passages": passages,
        "concepts": concepts,
        "relations": relations,
    }
    (PUBLIC_OUT / f"index{suffix}.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    bounds = {
        m["contentId"]: topic_bounds(m, t, embed_centered) if m.get("catalog") == "ingested" else fixed_bounds(m, t)
        for m, t, _ in episodes
    }
    segments_out = {cid: [{"id": i, "startMs": lo, "endMs": hi} for i, lo, hi in b]
                    for cid, b in bounds.items() if any(m["contentId"] == cid and m.get("catalog") == "ingested" for m, _, _ in episodes)}
    (OUT / f"segments{suffix}.json").write_text(json.dumps(segments_out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    chapters = chapter_titles(episodes, bounds)
    # Editorial titles (knowledge/episodes/<id>/chapters.editorial.json) override keyword titles.
    for meta_path in EPISODES.glob("*/chapters.editorial.json"):
        if meta_path.parent.name not in {m["contentId"] for m, _, _ in episodes}:
            continue  # only episodes of this build (keeps local-only titles out of public files)
        for segment_id, title in json.loads(meta_path.read_text(encoding="utf-8")).items():
            if segment_id.startswith("_"):
                continue
            hint = chapters.get(segment_id, {}).get("hint", "")
            chapters[segment_id] = {"title": title, "hint": hint, "method": "editorial, AI-assisted from the transcript"}
    (OUT / f"chapters{suffix}.json").write_text(json.dumps(chapters, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote src/data/knowledge/chapters.json ({len(chapters)} titled parts)", flush=True)

    ingested = []
    for meta in [m for m, _, _ in episodes] + [m for m in PENDING if include_pending(m)]:
        if meta.get("catalog") != "ingested":
            continue
        ingested.append({k: meta[k] for k in ("contentId", "versionId", "addedAt", "type", "rights", "deeper", "title", "description", "program", "language", "audio", "license") if k in meta})
    (OUT / f"catalog{suffix}.json").write_text(json.dumps(ingested, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote public/knowledge/index.json ({len(relations)} relations) and src/data/knowledge/catalog.json ({len(ingested)} ingested)", flush=True)




def is_restricted(meta):
    return meta.get("rights") == "unconfirmed"


def main():
    episodes = load_episodes()
    public = [e for e in episodes if not is_restricted(e[0])]
    print(f"== public index ({len(public)} episodes)", flush=True)
    build(public, "", lambda m: not is_restricted(m))
    if len(public) != len(episodes) or any(is_restricted(m) for m in PENDING):
        print(f"== local index incl. unconfirmed-rights media ({len(episodes)} episodes) — git-ignored", flush=True)
        build(episodes, ".local", lambda m: True)
    else:
        for path in (PUBLIC_OUT / "index.local.json", OUT / "catalog.local.json", OUT / "chapters.local.json", OUT / "segments.local.json"):
            path.unlink(missing_ok=True)

if __name__ == "__main__":
    main()

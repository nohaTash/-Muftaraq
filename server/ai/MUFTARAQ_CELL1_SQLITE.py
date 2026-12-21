# CELL 1 — MUFTARAQ FOUNDATION (SQLite, precomputed vectors)
import os, re, json, math, time, hashlib, random, sqlite3
from pathlib import Path
from dataclasses import dataclass, field, asdict
from collections import defaultdict, Counter
from typing import Dict, List, Tuple, Optional, Any
import numpy as np
import pandas as pd

SEED = 7
random.seed(SEED)
np.random.seed(SEED)

# PLATFORM / WORKSPACE
WORKSPACE_ID = "WS-DEMO"
DATA_MODE = "demo"


# The only data file. Upload this file to the Colab Files panel.
VECTOR_PATH = Path(os.environ.get("MUFTARAQ_DATABASE_PATH", str(Path(__file__).resolve().parents[2] / ".muftaraq-private" / "MUFTARAQ.db")))
DATABASE_PATH = VECTOR_PATH
ALLOW_NEW_EMBEDDINGS = False

try:
    from google.colab import userdata
    IN_COLAB = True
except ImportError:
    IN_COLAB = False
    userdata = None

def get_secret(name):
    value = os.getenv(name, "").strip()
    if value:
        return value
    if userdata is not None:
        try:
            return str(userdata.get(name) or "").strip()
        except Exception:
            pass
    return ""

# API CONFIG — use Colab Secrets or an environment variable.
# Existing keys in an active private notebook are reused. Never publish populated keys.
def configured_key(value):
    value=(value or "").strip()
    return value if value and not value.startswith("PUT_YOUR_") else ""

OPENAI_API_KEY = configured_key(get_secret("OPENAI_API_KEY") or globals().get("OPENAI_API_KEY") or "PUT_YOUR_OPENAI_API_KEY_HERE")
TAVILY_API_KEY = configured_key(get_secret("TAVILY_API_KEY") or globals().get("TAVILY_API_KEY") or "PUT_YOUR_TAVILY_API_KEY_HERE")
OPENALEX_API_KEY = configured_key(get_secret("OPENALEX_API_KEY") or globals().get("OPENALEX_API_KEY") or "PUT_YOUR_OPENALEX_API_KEY_HERE")

from openai import OpenAI

LLM_PROVIDER = "openai"
LLM_MODEL = os.getenv("MUFTARAQ_LLM_MODEL", "gpt-6.2-sol")
OPENAI_MODEL = LLM_MODEL
REASONING_EFFORT = "low"
MAX_OUTPUT_TOKENS = 4096
ROUTER_MAX_OUTPUT_TOKENS = 1536
LLM_CLIENT = OpenAI(api_key=OPENAI_API_KEY, timeout=90.0, max_retries=0) if OPENAI_API_KEY else None
client = LLM_CLIENT  # compatibility only; Cell 4 calls llm_json.
API_USAGE=[]
ALWAYS_WEB_SEARCH = False  # The Agent chooses tools when needed.

def llm_json(system,payload,*,schema,name="muftaraq_output",max_tokens=None):
    """One OpenAI Responses call with a strict JSON schema; no Gemini dependency."""
    if LLM_CLIENT is None:
        raise RuntimeError("OPENAI_API_KEY missing")
    response=LLM_CLIENT.responses.create(
        model=LLM_MODEL,
        instructions=system,
        input=json.dumps(payload,ensure_ascii=False),
        reasoning={"effort":REASONING_EFFORT},
        max_output_tokens=max_tokens or MAX_OUTPUT_TOKENS,
        store=False,
        text={"format":{"type":"json_schema","name":name,"strict":True,"schema":schema}}
    )
    usage=getattr(response,"usage",None)
    if usage is not None:
        API_USAGE.append({"name":name,"input_tokens":getattr(usage,"input_tokens",None),
                          "output_tokens":getattr(usage,"output_tokens",None)})
    if getattr(response,"status",None)!="completed":
        raise ValueError("incomplete_model_response")
    content=response.output_text
    if not content or not content.strip():raise ValueError("empty_model_response")
    try:obj=json.loads(content)
    except json.JSONDecodeError:raise ValueError("invalid_or_truncated_json") from None
    if not isinstance(obj,dict):raise ValueError("expected_json_object")
    return obj

def test_llm_connection():
    schema={"type":"object","properties":{"greeting":{"type":"string"}},
            "required":["greeting"],"additionalProperties":False}
    started=time.perf_counter()
    try:
        obj=llm_json("أجب بالعربية في JSON.",{"question":"عرّف بنفسك بجملة قصيرة."},
                     schema=schema,name="connection_test",max_tokens=512)
        if not isinstance(obj.get("greeting"),str):raise ValueError("invalid_test_schema")
        print("✅ OpenAI connected |",LLM_MODEL,"| JSON validated |",round(time.perf_counter()-started,2),"s")
        print(obj["greeting"])
        return True
    except Exception as exc:
        print("❌ OpenAI:",type(exc).__name__,"HTTP:",getattr(exc,"status_code",None))
        return False

OPENALEX_BASE_URL = "https://api.openalex.org"
TAVILY_BASE_URL = "https://api.tavily.com"
WEB_FALLBACK_ENABLED = bool(TAVILY_API_KEY)
SCIENTIFIC_RESEARCH_ENABLED = bool(OPENALEX_API_KEY)
RESEARCH_CONFIG = {"provider": "OpenAlex", "max_results": 8, "timeout_seconds": 30,
                   "require_source_url": True, "include_doi_when_available": True}
WEB_CONFIG = {"provider": "Tavily", "max_results": 5, "timeout_seconds": 30,
              "require_source_url": True}

# E5 / RETRIEVAL
EMBED_MODEL = "intfloat/multilingual-e5-large"
USE_E5_PREFIX = True
EMBED_DIM = 1024
EMBED_MAX_TOKENS = 512
EMBED_BATCH_SIZE = 8
ALL_COLLECTIONS = ["muftaraq_episodes_e5_v1", "muftaraq_podcasts_e5_v1",
                   "muftaraq_demo_experts_e5_v1"]
COLLECTIONS = {"archive": ALL_COLLECTIONS[0], "podcasts": ALL_COLLECTIONS[1],
               "experts": ALL_COLLECTIONS[2]}
# Route user intent to one or multiple tools; scores must be calibrated, not copied from UJ.
ROUTER = {"max_candidates": 3, "strong_score": None, "strong_margin": None,
          "weak_score": None, "require_evidence": True, "allow_multi_tool": True}
RETR = {"dense_k_each": 15, "bm25_k_each": 15, "final_k": 8, "rrf_k": 60,
        "max_context_chars": 16000, "max_chunk_chars": 1800}
COL_OVERRIDES = {"archive": {"dense_k_each": 20}, "experts": {"dense_k_each": 15},
                 "podcasts": {"dense_k_each": 10}}
TOOL_ROUTES = {
    "archive_search": "Hybrid retrieval of episode and podcast metadata",
    "expert_search": "Permitted synthetic contributor projection, then availability check",
    "audience_analytics": "Deterministic pandas or SQL aggregations, not vectors",
    "gap_detection": "Compare aggregate audience signals with archive evidence",
    "scientific_research": "OpenAlex scholarly metadata and links",
    "web_search": "Tavily fallback for missing external information",
    "episode_brief": "Combine relevant tool results into a draft for human review",
}
TOPIC_LABELS = {0:"الرياضة",1:"تجارب الحياة",2:"علم النفس",3:"التقنية",
                4:"التعليم",5:"الأعمال",6:"الرعاية الصحية"}
AVAILABILITY_LABELS = {0:"متاح الآن",1:"بالتنسيق المسبق",2:"غير متاح"}
def normalize_text(s: Any) -> str:
    if s is None: return ""
    t = str(s).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789"))
    return re.sub(r"\s+", " ", t.replace("٪","%")).strip()

def bm25_tokens(s):
    t = normalize_text(s).lower()
    t = re.sub(r"[\u064b-\u065f\u0670\u0640]", "", t)
    t = re.sub("[أإآ]", "ا", t).replace("ى","ي")
    return re.findall(r"[^\W_]+", t, flags=re.UNICODE)

def safe_round(x, ndigits=4):
    try: return None if x is None else round(float(x),ndigits)
    except (TypeError,ValueError): return x

def safe_block_fingerprint(text):
    return hashlib.sha256(normalize_text(text).encode("utf-8")).hexdigest()

def cap_chars(text,max_chars):
    return text if len(text or "") <= max_chars else text[:max_chars].rstrip()+" …"

def make_tool_response(*,ok,tool_name,task_type,summary_ar,structured_output=None,
                       warnings=None,error=None,provenance=None,raw_output=None):
    return {"ok":ok,"tool_name":tool_name,"task_type":task_type,"summary_ar":summary_ar,
            "structured_output":structured_output or {},"warnings":warnings or [],
            "error":error,"provenance":provenance or {},"raw_output":raw_output or {}}

def prepare_tables(data):
    # Raw demo rows remain structured; do not pass full private records to an LLM.
    session_df=pd.DataFrame(data["sessions"]).drop(columns=["searches"])
    session_df["date"]=pd.to_datetime(session_df["date"],format="%Y-%m-%d")
    searches_df=pd.DataFrame([{**q,"session_id":s["session_id"],"date":s["date"],
        "episode_id":s["episode_id"],"listener_id":s["listener_id"]}
        for s in data["sessions"] for q in s["searches"]])
    searches_df["date"]=pd.to_datetime(searches_df["date"],format="%Y-%m-%d")
    # Mirrors the app's indexable() scope: no names, biographies, private data, or identity claims.
    expert_index_rows=[{"id":r["id"],"expertise":r["expertise"],"topics":r["topics"],
        "years":r["years"],"tags":r["tags"] if r["shareTags"] else "",
        "data_type":"synthetic","workspace_id":WORKSPACE_ID}
        for r in data["experts"] if r["active"]]
    return session_df,searches_df,expert_index_rows

def permitted_demo_profile(expert_id):
    # Demo display only; production must enforce authenticated server authorization and current consent.
    r=EXPERT_BY_ID.get(expert_id)
    if not r or not r["active"] or r["workspace_id"]!=WORKSPACE_ID:
        return None
    masked=r["visibility"]=="anonymous"
    return {"id":r["id"],"name":"مساهم مجهول" if masked else r["name"],
            "title":TOPIC_LABELS[r["expertise"]] if masked else r["title"],
            "qualification":None if masked else r["qualification"],
            "specialties":None if masked else r["specialties"],
            "organization":None if masked else r["organization"],
            "years":r["years"],"availability":AVAILABILITY_LABELS[r["availability"]],
            "can_invite":bool(r["invitations"] and r["availability"]!=2),
            "verification_status":"not_verified","data_type":"synthetic"}

# Lazy models: Cell 1 never downloads model weights until an embedding operation is requested.
embedder=None  # encode queries only, lazily
def get_embedder():
    global embedder
    if embedder is None:
        import torch
        from sentence_transformers import SentenceTransformer
        device="cuda" if torch.cuda.is_available() else "cpu"
        embedder=SentenceTransformer(EMBED_MODEL,device=device)
        embedder.max_seq_length=EMBED_MAX_TOKENS
        dimension = (embedder.get_embedding_dimension() if hasattr(embedder, "get_embedding_dimension") else embedder.get_sentence_embedding_dimension())
        if dimension!=EMBED_DIM:
            raise RuntimeError("Unexpected embedding dimension")
    return embedder

def encode_texts(texts,kind="query"):
    if kind != "query": raise RuntimeError("Document embedding is disabled; use the saved vectors.")
    if isinstance(texts,str):texts=[texts]
    values=[normalize_text(t) for t in texts]
    if not values or any(not x for x in values):raise ValueError("Empty text")
    return get_embedder().encode([f"{kind}: {v}" for v in values],
        batch_size=EMBED_BATCH_SIZE,normalize_embeddings=True,convert_to_numpy=True)

INDEX_SCHEMA = "muftaraq-demo-index-v1"
SNAPSHOT_NAME = "muftaraq_demo_e5_v1.json.gz"
INDEX_METADATA = {"schema": INDEX_SCHEMA, "model": EMBED_MODEL,
                  "dimension": EMBED_DIM, "workspace": WORKSPACE_ID, "distance": "cosine"}
if WORKSPACE_ID != "WS-DEMO":
    raise RuntimeError("Demo Cell 2 only: do not index real workspace data.")


# Read-only in-memory view of the stored index. No second database on disk.
# The Chroma-shaped methods preserve the interface used by retrieval code.
class StoredCollection:
    def __init__(self, name):
        self.name = name
        self.metadata = INDEX_METADATA.copy()
        self.rows = INDEX_RECORDS[name]
        self.matrix = np.stack([PRECOMPUTED_VECTORS[name][r["id"]] for r in self.rows])

    def count(self):
        return len(self.rows)

    def get(self, ids=None, include=None, limit=None, offset=0):
        include = ["documents", "metadatas"] if include is None else include
        selected = set([ids] if isinstance(ids,str) else ids) if ids is not None else None
        positions = [i for i,r in enumerate(self.rows) if selected is None or r["id"] in selected]
        positions = positions[offset:] if limit is None else positions[offset:offset+limit]
        result = {"ids":[self.rows[i]["id"] for i in positions]}
        if "documents" in include: result["documents"] = [self.rows[i]["document"] for i in positions]
        if "metadatas" in include: result["metadatas"] = [self.rows[i]["metadata"].copy() for i in positions]
        if "embeddings" in include: result["embeddings"] = self.matrix[positions].copy()
        return result

    def query(self, query_embeddings, n_results=10, include=None):
        include = ["documents", "metadatas", "distances"] if include is None else include
        q = np.asarray(query_embeddings,dtype=np.float32)
        if q.ndim == 1: q = q[None,:]
        if q.ndim != 2 or q.shape[1] != EMBED_DIM or not np.isfinite(q).all():
            raise ValueError("Invalid query embedding")
        norms = np.linalg.norm(q,axis=1)
        if np.any(norms==0): raise ValueError("Zero query embedding")
        scores = np.clip((q/norms[:,None]) @ (self.matrix/np.linalg.norm(self.matrix,axis=1)[:,None]).T,-1,1)
        k = max(0,min(int(n_results),self.count()))
        out = {"ids":[]}
        for key in include: out[key]=[]
        for row in scores:
            order = np.argsort(-row,kind="stable")[:k]
            # Preserve similarity ranking, not SQL order.
            out["ids"].append([self.rows[i]["id"] for i in order])
            if "documents" in include: out["documents"].append([self.rows[i]["document"] for i in order])
            if "metadatas" in include: out["metadatas"].append([self.rows[i]["metadata"].copy() for i in order])
            if "distances" in include: out["distances"].append((1-row[order]).tolist())
            if "embeddings" in include: out["embeddings"].append(self.matrix[order].copy())
        return out

class StoredIndex:
    def __init__(self):
        self.collections = {name:StoredCollection(name) for name in ALL_COLLECTIONS}
    def list_collections(self): return list(self.collections.values())
    def get_collection(self,name,embedding_function=None):
        return self.collections[name]

def initialize():
    global DATA, MANIFESTS, EPISODES, PODCASTS, EXPERTS, SESSIONS
    global EPISODE_BY_ID, EXPERT_BY_ID, AUDIENCE_DF, SEARCH_DF, EXPERT_INDEX_ROWS
    global VECTOR_METADATA, VECTOR_COLLECTIONS, VECTOR_SNAPSHOT, PRECOMPUTED_VECTORS
    global VECTOR_COUNT, EXISTING_COLLECTIONS, INDEX_RECORDS, chroma, BM25Okapi, requests, device
    if not DATABASE_PATH.is_file():
        raise FileNotFoundError(f"Place MUFTARAQ.db in {DATABASE_PATH.parent} or set MUFTARAQ_DATABASE_PATH.")
    # Read-only: do not accidentally create an empty database or alter the supplied file.
    with sqlite3.connect(DATABASE_PATH.resolve().as_uri()+"?mode=ro",uri=True) as db:
        DATA = {name:[json.loads(row[0]) for row in db.execute(f"SELECT payload FROM {name} ORDER BY rowid")]
                for name in ("episodes","podcasts","experts","sessions")}
        MANIFESTS = {name:json.loads(payload) for name,payload in db.execute("SELECT name,payload FROM manifests")}
        header = {k:json.loads(v) for k,v in db.execute("SELECT key,value FROM metadata")}
        if header["schema"] != INDEX_SCHEMA or header["metadata"] != INDEX_METADATA:
            raise ValueError("Database embedding schema/model mismatch")
        VECTOR_METADATA = header["metadata"]
        INDEX_RECORDS = {c:[] for c in ALL_COLLECTIONS}
        PRECOMPUTED_VECTORS = {c:{} for c in ALL_COLLECTIONS}
        VECTOR_COLLECTIONS = {c:[] for c in ALL_COLLECTIONS}
        for c,rid,doc,md_json,fp,blob in db.execute(
            "SELECT d.collection,d.id,d.document,d.metadata,d.fingerprint,e.vector "
            "FROM documents d LEFT JOIN embeddings e ON d.collection=e.collection AND d.id=e.id ORDER BY d.rowid"):
            md = json.loads(md_json)
            md_without_fp = {k:v for k,v in md.items() if k!="fingerprint"}
            actual = hashlib.sha256(json.dumps([doc,md_without_fp],ensure_ascii=False,sort_keys=True).encode("utf-8")).hexdigest()
            if actual!=fp or md.get("fingerprint")!=fp or blob is None:
                raise ValueError(f"Document/vector mismatch: {rid}")
            vec = np.frombuffer(blob,dtype="<f4").copy()
            if vec.shape!=(EMBED_DIM,) or not np.isfinite(vec).all() or abs(np.linalg.norm(vec)-1)>0.001:
                raise ValueError(f"Invalid saved vector: {rid}")
            INDEX_RECORDS[c].append({"collection":c,"id":rid,"document":doc,"metadata":md})
            PRECOMPUTED_VECTORS[c][rid]=vec
            VECTOR_COLLECTIONS[c].append({"id":rid,"fingerprint":fp,"embedding":vec})
        signature_payload = [(c,r["id"],r["metadata"]["fingerprint"]) for c,rows in sorted(INDEX_RECORDS.items()) for r in sorted(rows,key=lambda x:x["id"])]
        signature=hashlib.sha256(json.dumps([INDEX_METADATA,signature_payload],ensure_ascii=False,sort_keys=True).encode("utf-8")).hexdigest()
        if signature!=header["signature"]:raise ValueError("Database index signature mismatch")
        if db.execute("SELECT COUNT(*) FROM embeddings").fetchone()[0] != sum(map(len,INDEX_RECORDS.values())):
            raise ValueError("Unexpected embedding count")
    EPISODES,PODCASTS,EXPERTS,SESSIONS=(DATA[k] for k in ("episodes","podcasts","experts","sessions"))
    EPISODE_BY_ID={r["episode_id"]:r for r in EPISODES}
    EXPERT_BY_ID={r["id"]:r for r in EXPERTS}
    AUDIENCE_DF,SEARCH_DF,EXPERT_INDEX_ROWS=prepare_tables(DATA)
    expected={ALL_COLLECTIONS[0]:set(EPISODE_BY_ID), ALL_COLLECTIONS[1]:{r["podcast_id"] for r in PODCASTS},
              ALL_COLLECTIONS[2]:{r["id"] for r in EXPERT_INDEX_ROWS}}
    for name,ids in expected.items():
        if ids!=set(PRECOMPUTED_VECTORS[name]): raise ValueError(f"Source ID mismatch: {name}")
    VECTOR_SNAPSHOT={**header,"collections":VECTOR_COLLECTIONS}
    VECTOR_COUNT=sum(map(len,PRECOMPUTED_VECTORS.values()))
    EXISTING_COLLECTIONS=list(ALL_COLLECTIONS)
    chroma=StoredIndex()
    from rank_bm25 import BM25Okapi
    import requests
    import torch
    device="cuda" if torch.cuda.is_available() else "cpu"
    print("="*65,"MUFTARAQ AI — FOUNDATION",sep="\n")
    print("Database:",DATABASE_PATH)
    print(f"Episodes: {len(EPISODES)} | Podcasts: {len(PODCASTS)} | Experts: {len(EXPERTS)}")
    print(f"Audience sessions: {len(AUDIENCE_DF)} | Search events: {len(SEARCH_DF)}")
    print(f"Embedding: {EMBED_MODEL} | Dimensions: {EMBED_DIM}")
    for name in ALL_COLLECTIONS: print(f"{name}: {len(PRECOMPUTED_VECTORS[name])} vectors")
    print(f"Total vectors: {VECTOR_COUNT} | Paid API calls: 0 | New document embeddings: DISABLED")
    print(f"OpenAI: {bool(OPENAI_API_KEY)} | Model: {LLM_MODEL} | Tavily: {bool(TAVILY_API_KEY)} | OpenAlex: {bool(OPENALEX_API_KEY)}")
    print("✅ Cell 1 — Ready for Retrieval")

initialize()

"""Improve a Whisper transcript with the Azure text model, keeping every timing.

    .venv-knowledge/Scripts/python.exe -I -X utf8 scripts/knowledge/azure_enrich.py <contentId> [--correct] [--titles] [--overwrite-titles]

--correct  Fixes misheard words and adds punctuation, cue by cue, without adding, removing or
           reordering content. Writes knowledge/episodes/<id>/transcript.corrected.json (same cues,
           same startMs/endMs). build_index.py prefers this file when it exists. A cue whose
           correction drifts too far from the original keeps the original text.
--titles   Writes chapters.editorial.json: one short Arabic title (+ English) per topic section,
           summarising only what is said in it. Run build_index.py first so the sections exist.
           An existing file is kept unless --overwrite-titles.

Reads AZURE_AI_ENDPOINT, AZURE_AI_KEY, AZURE_CHAT_DEPLOYMENT, AZURE_API_VERSION from .env (git-ignored).
The transcript text is sent to Azure. The key is never printed.
"""
import argparse
import difflib
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
EPISODES = ROOT / "knowledge" / "episodes"
BATCH = 40          # cues per correction request
CONTEXT = 4         # previous cues sent as read-only context
WORKERS = 3


def env():
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    endpoint, key = os.environ.get("AZURE_AI_ENDPOINT", "").rstrip("/"), os.environ.get("AZURE_AI_KEY", "")
    if not endpoint or not key:
        sys.exit("Missing AZURE_AI_ENDPOINT or AZURE_AI_KEY in .env")
    return endpoint, key, os.environ.get("AZURE_CHAT_DEPLOYMENT", "gpt-4.1-mini"), os.environ.get("AZURE_API_VERSION", "2025-03-01-preview")


ENDPOINT, KEY, DEPLOYMENT, VERSION = (None,) * 4


def chat(system: str, user: str, max_tokens: int = 4000) -> dict:
    url = f"{ENDPOINT}/openai/deployments/{DEPLOYMENT}/chat/completions?api-version={VERSION}"
    body = {"messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "temperature": 0, "max_tokens": max_tokens, "response_format": {"type": "json_object"}}
    for attempt in range(6):
        r = requests.post(url, headers={"api-key": KEY}, json=body, timeout=180)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(min(60, 4 * 2 ** attempt))
            continue
        if r.status_code != 200:
            sys.exit(f"Azure answered {r.status_code}: {r.text[:500]}")
        return json.loads(r.json()["choices"][0]["message"]["content"])
    sys.exit("Azure kept refusing (rate limit). Try again later.")


CORRECT_SYSTEM = """You correct an automatic Arabic transcript of a spoken podcast (Gulf/Saudi dialect).
For each numbered line, return the same line with ONLY these changes:
- fix words the speech recogniser clearly misheard, using the surrounding meaning (e.g. «الجزية الخامسة» in a list of parts → «الجزئية الخامسة»; «المراوخ» → «المراوغ»);
- add natural Arabic punctuation (، . ؟).
Never translate, summarise, rephrase, reorder, merge or split lines, never convert dialect to formal Arabic, never add words that were not said, never remove repetitions or filler words.
If a line is already right, return it unchanged.
Answer JSON: {"lines": {"<number>": "<corrected line>", ...}} with exactly the numbers you were given."""


def correct(content_id: str, raw: dict, glossary: str) -> dict:
    cues = raw["cues"]
    batches = [(i, cues[i:i + BATCH]) for i in range(0, len(cues), BATCH)]

    def run(item):
        start, batch = item
        context = "\n".join(c["text"] for c in cues[max(0, start - CONTEXT):start])
        lines = "\n".join(f"{n}: {c['text']}" for n, c in enumerate(batch))
        user = (f"Names and terms that may appear: {glossary}\n\n" if glossary else "") + \
               (f"Previous lines (context only, do not return):\n{context}\n\n" if context else "") + f"Lines:\n{lines}"
        out = chat(CORRECT_SYSTEM, user).get("lines", {})
        fixed = []
        for n, c in enumerate(batch):
            new = str(out.get(str(n), c["text"])).strip() or c["text"]
            # Guard: punctuation and spelling only. A large change means the model rewrote the line.
            plain = lambda s: "".join(ch for ch in s if ch.isalnum())
            if difflib.SequenceMatcher(None, plain(c["text"]), plain(new)).ratio() < 0.75:
                new = c["text"]
            fixed.append(new)
        return start, fixed

    done = 0
    result = {}
    with ThreadPoolExecutor(WORKERS) as pool:
        for start, fixed in pool.map(run, batches):
            result[start] = fixed
            done += len(fixed)
            print(f"  corrected {done}/{len(cues)} cues", flush=True)
    out_cues, changed = [], 0
    for start, batch in batches:
        for c, new in zip(batch, result[start]):
            changed += new != c["text"]
            item = {k: v for k, v in c.items() if k != "words"}  # word timings belong to the original wording
            out_cues.append({**item, "text": new, "originalText": c["text"], "reviewStatus": "ai-corrected-unreviewed"})
    print(f"  {changed} of {len(cues)} cues changed", flush=True)
    return {**raw, "cues": out_cues, "correctedBy": f"azure:{DEPLOYMENT}", "correctedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z")}


TITLE_SYSTEM = """You title one section of an Arabic podcast episode from its transcript.
Write a short Arabic title (at most 10 words) that says what is discussed in THIS section only, in clear Modern Standard Arabic,
plus a faithful English translation. Use only what is said; no claims, quotes or names that are not in the text.
Answer JSON: {"ar": "...", "en": "..."}"""


def titles(content_id: str, transcript: dict) -> dict:
    segments = json.loads((ROOT / "src" / "data" / "knowledge" / "segments.local.json").read_text(encoding="utf-8")).get(content_id)
    if not segments:
        sys.exit("No sections for this episode yet: run build_index.py first.")
    cues = transcript["cues"]

    def run(seg):
        text = " ".join(c["text"] for c in cues if seg["startMs"] <= c["startMs"] < seg["endMs"])
        return seg["id"], chat(TITLE_SYSTEM, text[:9000], 200)

    with ThreadPoolExecutor(WORKERS) as pool:
        pairs = list(pool.map(run, segments))
    out = {"_method": f"Titles generated by Azure {DEPLOYMENT} from this episode's transcript, one per section; review before publishing."}
    for sid, t in pairs:
        out[sid] = {"ar": str(t.get("ar", "")).strip(), "en": str(t.get("en", "")).strip()}
        print(f"  {sid.rsplit('-', 1)[-1]}: {out[sid]['ar']}", flush=True)
    return out


def main():
    global ENDPOINT, KEY, DEPLOYMENT, VERSION
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("content_id")
    p.add_argument("--correct", action="store_true")
    p.add_argument("--titles", action="store_true")
    p.add_argument("--overwrite-titles", action="store_true")
    p.add_argument("--glossary", default="", help="names/terms to help spelling, e.g. 'بودكاست الهنوف، وثبة'")
    args = p.parse_args()
    ENDPOINT, KEY, DEPLOYMENT, VERSION = env()
    folder = EPISODES / args.content_id
    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
    raw = json.loads((folder / meta["transcript"]).resolve().read_text(encoding="utf-8"))
    corrected_path = folder / "transcript.corrected.json"

    if args.correct:
        print(f"correcting {len(raw['cues'])} cues with {DEPLOYMENT} …", flush=True)
        corrected_path.write_text(json.dumps(correct(args.content_id, raw, args.glossary), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"wrote {corrected_path.relative_to(ROOT)}", flush=True)
    if args.titles:
        target = folder / "chapters.editorial.json"
        if target.exists() and not args.overwrite_titles:
            print(f"kept existing {target.relative_to(ROOT)} (use --overwrite-titles to replace)")
        else:
            source = json.loads(corrected_path.read_text(encoding="utf-8")) if corrected_path.exists() else raw
            target.write_text(json.dumps(titles(args.content_id, source), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print(f"wrote {target.relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()

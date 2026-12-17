"""Compare Azure transcription with our current Whisper transcript on a short clip.

    .venv-knowledge/Scripts/python.exe -I -X utf8 scripts/knowledge/azure_transcribe_test.py --check
    .venv-knowledge/Scripts/python.exe -I -X utf8 scripts/knowledge/azure_transcribe_test.py \
        public/video/ingested/ALHANOUF-SITT-SHAKHSIYAT-SAMMA.mp4 --start 3538 --seconds 300

Reads AZURE_AI_ENDPOINT, AZURE_AI_KEY, AZURE_TRANSCRIBE_DEPLOYMENT and AZURE_API_VERSION from .env
(git-ignored; see .env.example). The key is never printed. The clip is sent to Azure, so only use
media you are allowed to send there. Output goes to knowledge/compare/ (git-ignored): the clip, the
Azure text, and a side-by-side Markdown file with the Whisper text for the same time range.
"""
import argparse
import json
import os
import sys
from pathlib import Path

import av
import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "knowledge" / "compare"


def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
    endpoint = os.environ.get("AZURE_AI_ENDPOINT", "").rstrip("/")
    key = os.environ.get("AZURE_AI_KEY", "")
    if not endpoint or not key:
        sys.exit("Missing AZURE_AI_ENDPOINT or AZURE_AI_KEY in .env (copy .env.example to .env and fill it in).")
    return endpoint, key, os.environ.get("AZURE_TRANSCRIBE_DEPLOYMENT", "gpt-4o-transcribe"), os.environ.get("AZURE_API_VERSION", "2025-03-01-preview")


def cut_clip(src: Path, dst: Path, start_s: float, seconds: float) -> None:
    """Mono 16 kHz MP3 of [start, start+seconds)."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    end_s = start_s + seconds
    with av.open(str(src)) as inp, av.open(str(dst), "w", format="mp3") as out:
        audio = inp.streams.audio[0]
        inp.seek(int(start_s / audio.time_base), stream=audio)
        stream = out.add_stream("libmp3lame", rate=16000, layout="mono")
        stream.bit_rate = 48_000
        resampler = av.AudioResampler(format="s16p", layout="mono", rate=16000)
        for frame in inp.decode(audio):
            t = float(frame.pts * audio.time_base)
            if t < start_s:
                continue
            if t >= end_s:
                break
            for rf in resampler.resample(frame):
                for pkt in stream.encode(rf):
                    out.mux(pkt)
        for pkt in stream.encode(None):
            out.mux(pkt)


def transcribe(endpoint, key, deployment, version, clip: Path, prompt: str) -> str:
    url = f"{endpoint}/openai/deployments/{deployment}/audio/transcriptions?api-version={version}"
    with clip.open("rb") as f:
        r = requests.post(url, headers={"api-key": key}, timeout=600,
                          files={"file": (clip.name, f, "audio/mpeg")},
                          data={"language": "ar", "response_format": "json", **({"prompt": prompt} if prompt else {})})
    if r.status_code != 200:
        sys.exit(f"Azure answered {r.status_code}: {r.text[:600]}")
    return r.json().get("text", "").strip()


def whisper_text(content_id: str, start_s: float, seconds: float) -> str:
    raw = ROOT / "knowledge" / "episodes" / content_id / "transcript.raw.json"
    if not raw.exists():
        return "(no Whisper transcript for this file)"
    data = json.loads(raw.read_text(encoding="utf-8"))
    cues = data.get("cues") or data.get("segments") or data
    a, b = start_s * 1000, (start_s + seconds) * 1000
    return " ".join(c["text"].strip() for c in cues if a <= (c.get("startMs") if "startMs" in c else c["start"] * 1000) < b)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("media", type=Path, nargs="?")
    p.add_argument("--start", type=float, default=0, help="seconds")
    p.add_argument("--seconds", type=float, default=300)
    p.add_argument("--prompt", default="", help="names and terms to help spelling, e.g. 'بودكاست الهنوف، وثبة'")
    p.add_argument("--check", action="store_true", help="only test the connection with a 5-second silent clip")
    args = p.parse_args()
    endpoint, key, deployment, version = load_env()

    if args.check:
        OUT.mkdir(parents=True, exist_ok=True)
        clip = OUT / "check-silence.mp3"
        with av.open(str(clip), "w", format="mp3") as out:
            stream = out.add_stream("libmp3lame", rate=16000, layout="mono")
            import numpy as np
            frame = av.AudioFrame.from_ndarray(np.zeros((1, 16000 * 5), dtype=np.int16), format="s16p", layout="mono")
            frame.sample_rate = 16000
            for pkt in stream.encode(frame):
                out.mux(pkt)
            for pkt in stream.encode(None):
                out.mux(pkt)
        transcribe(endpoint, key, deployment, version, clip, "")
        print(f"Connected: deployment '{deployment}' answered.")
        return

    if not args.media:
        sys.exit("Give a media file, or --check.")
    content_id = args.media.stem
    tag = f"{content_id}-{int(args.start)}-{int(args.seconds)}"
    clip = OUT / f"{tag}.mp3"
    cut_clip(args.media, clip, args.start, args.seconds)
    azure = transcribe(endpoint, key, deployment, version, clip, args.prompt)
    (OUT / f"{tag}.azure.txt").write_text(azure + "\n", encoding="utf-8")
    md = OUT / f"{tag}.compare.md"
    clock = lambda s: f"{int(s // 3600)}:{int(s % 3600 // 60):02d}:{int(s % 60):02d}"
    md.write_text(
        f"# {content_id} · {clock(args.start)}–{clock(args.start + args.seconds)}\n\n"
        f"## Azure ({deployment})\n\n{azure}\n\n## Whisper (current)\n\n{whisper_text(content_id, args.start, args.seconds)}\n",
        encoding="utf-8")
    print(f"wrote {md.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

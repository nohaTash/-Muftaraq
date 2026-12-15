"""Ingest one real episode into MUFTARAQ's knowledge pipeline (local, offline).

Input : an audio/video file + a meta JSON written by a human (title, source, licence).
Output: public/audio/ingested/<contentId>.mp3            (mono 44.1 kHz 64 kb/s, content unchanged)
        knowledge/episodes/<contentId>/meta.json          (validated metadata + measured duration)
        knowledge/episodes/<contentId>/transcript.raw.*   (Whisper, explicitly automatic-unreviewed)

Usage (from the repo root):
  .venv-knowledge/Scripts/python.exe -I scripts/knowledge/ingest_episode.py <input-file> <meta.json>

Required meta fields: contentId, title.ar, title.en, description.ar, description.en, program{id,title,categoryIds,tone},
license{name,url,author{ar,en},sourceTitle,sourceUrl}. Nothing is invented: missing fields stop the run.
"""

import argparse
import hashlib
import json
from datetime import datetime, timezone
import shutil
import subprocess
import sys
from pathlib import Path

import av
from huggingface_hub import snapshot_download

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import transcribe_episode as whisper_tools  # noqa: E402  (Noha's transcription module, reused as-is)

WHISPER_REPO = "Systran/faster-whisper-small"
REQUIRED = [
    ("contentId",), ("title", "ar"), ("title", "en"), ("description", "ar"), ("description", "en"),
    ("program", "id"), ("program", "title", "ar"), ("program", "title", "en"), ("program", "categoryIds"), ("program", "tone"),
    ("license", "name"), ("license", "url"), ("license", "author", "ar"), ("license", "sourceTitle"), ("license", "sourceUrl"),
]


def require(meta):
    missing = []
    # Real third-party media without cleared rights may be ingested for LOCAL testing only;
    # it must still name its owner, but may lack a public licence URL.
    unconfirmed = meta.get("rights") == "unconfirmed"
    for path in REQUIRED:
        if unconfirmed and path in (("license", "url"), ("license", "sourceUrl")):
            continue
        node = meta
        for key in path:
            node = node.get(key) if isinstance(node, dict) else None
        if node in (None, "", []):
            missing.append(".".join(path))
    if missing:
        raise SystemExit(f"meta.json is missing: {', '.join(missing)}")


def extract_mp3(src: Path, dst: Path) -> int:
    """Audio track only, re-encoded mono MP3. Returns duration in ms."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    with av.open(str(src)) as inp, av.open(str(dst), "w", format="mp3") as out:
        stream = out.add_stream("libmp3lame", rate=44100, layout="mono")
        stream.bit_rate = 64_000
        resampler = av.AudioResampler(format="s16p", layout="mono", rate=44100)
        for frame in inp.decode(inp.streams.audio[0]):
            for rf in resampler.resample(frame):
                for pkt in stream.encode(rf):
                    out.mux(pkt)
        for rf in resampler.resample(None):
            for pkt in stream.encode(rf):
                out.mux(pkt)
        for pkt in stream.encode(None):
            out.mux(pkt)
    with av.open(str(dst)) as check:
        return round(float(check.duration) / av.time_base * 1000)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("input", type=Path)
    parser.add_argument("meta", type=Path)
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--model-repo", default=WHISPER_REPO, help="e.g. mobiuslabsgmbh/faster-whisper-large-v3-turbo for dialects")
    parser.add_argument("--model-path", type=Path, help="a local CTranslate2 Whisper folder (skips the Hugging Face download)")
    parser.add_argument("--reuse", action="store_true", help="skip copying/extracting when the outputs already exist")
    parser.add_argument("--keep-video", action="store_true", help="input is a browser-playable MP4 (H.264/AAC): serve it as the episode's video")
    parser.add_argument("--skip-transcription", action="store_true", help="only extract audio and write meta")
    args = parser.parse_args()

    meta = json.loads(args.meta.read_text(encoding="utf-8"))
    require(meta)
    content_id = meta["contentId"]
    version_id = meta.get("versionId") or f"{content_id}-v1"
    audio_rel = f"audio/ingested/{content_id}.mp3"
    mp3 = ROOT / "public" / audio_rel
    out_dir = ROOT / "knowledge" / "episodes" / content_id
    out_dir.mkdir(parents=True, exist_ok=True)

    video = None
    if args.keep_video:
        with av.open(str(args.input)) as probe:
            v = probe.streams.video[0].codec_context
            if v.name != "h264" or probe.streams.audio[0].codec_context.name != "aac":
                raise SystemExit("--keep-video needs H.264 video + AAC audio (plays in every browser without transcoding)")
            video = {"width": v.width, "height": v.height}
        video_rel = f"video/ingested/{content_id}.mp4"
        (ROOT / "public" / video_rel).parent.mkdir(parents=True, exist_ok=True)
        if not (args.reuse and (ROOT / "public" / video_rel).is_file()):
            print(f"[0/3] copying video → public/{video_rel}", flush=True)
            shutil.copyfile(args.input, ROOT / "public" / video_rel)
        # Transcription audio stays outside public/ (git-ignored inbox).
        mp3 = args.input.parent / f"{content_id}.transcription.mp3"

    if args.reuse and mp3.is_file():
        with av.open(str(mp3)) as check:
            duration_ms = round(float(check.duration) / av.time_base * 1000)
    else:
        print(f"[1/3] extracting audio for transcription → {mp3}", flush=True)
        duration_ms = extract_mp3(args.input, mp3)

    media_url = f"/video/ingested/{content_id}.mp4" if video else f"/{audio_rel}"
    # When the episode first joined MUFTARAQ — kept across re-ingestion; shown as "new on the platform".
    previous = json.loads((out_dir / "meta.json").read_text(encoding="utf-8")) if (out_dir / "meta.json").exists() else {}
    added_at = meta.get("addedAt") or previous.get("addedAt") or datetime.now(timezone.utc).isoformat(timespec="seconds")
    meta_out = {
        **meta,
        "versionId": version_id,
        "addedAt": added_at,
        "language": meta.get("language", "ar"),
        "catalog": meta.get("catalog", "ingested"),
        "audio": {"url": media_url, "durationMs": duration_ms, **({"video": video} if video else {})},
        "transcript": "transcript.raw.json",
    }
    (out_dir / "meta.json").write_text(json.dumps(meta_out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.skip_transcription:
        return

    print("[2/3] fetching Whisper model (cached after first run)", flush=True)
    model_path = args.model_path or Path(snapshot_download(args.model_repo, allow_patterns=["*.json", "model.bin", "vocabulary.*"]))

    print("[3/3] transcribing (CPU, int8) — partial results published as they arrive", flush=True)
    transcribe_progressively(mp3, out_dir, model_path, args, meta, content_id, version_id)


def transcribe_progressively(mp3, out_dir, model_path, args, meta, content_id, version_id):
    """Same Whisper settings and exports as scripts/transcribe_episode.py, but every PUBLISH_EVERY cues
    the transcript so far is written (status 'automatic-partial') and the knowledge index is rebuilt,
    so the app shows the transcript and titled parts while the rest is still being transcribed."""
    from faster_whisper import WhisperModel
    import importlib.metadata
    import platform

    PUBLISH_EVERY = 120
    options = {
        "language": "ar", "beam_size": 5, "task": "transcribe", "word_timestamps": True, "vad_filter": True,
        "vad_parameters": {"min_silence_duration_ms": 500, "speech_pad_ms": 400}, "condition_on_previous_text": False,
    }
    model = WhisperModel(str(model_path), device="cpu", compute_type="int8", cpu_threads=args.threads)
    segments, info = model.transcribe(whisper_tools.decode_mp3(mp3), **options)
    with mp3.open("rb") as handle:
        checksum = hashlib.file_digest(handle, "sha256").hexdigest()

    def publish(cues, final):
        transcript = {
            "contentId": content_id, "sourceVersionId": version_id, "sourceFile": mp3.name, "sourceSha256": checksum,
            "status": "automatic-unreviewed" if final else "automatic-partial",
            "license": meta["license"]["name"], "durationMs": round(info.duration * 1000),
            "speechWithPaddingMs": round(info.duration_after_vad * 1000), "language": info.language,
            **({} if final else {"transcribedThroughMs": cues[-1]["endMs"]}),
            "model": {
                "repo": args.model_repo, "snapshot": Path(model_path).name, "python": platform.python_version(),
                "device": "cpu", "computeType": "int8", "threads": args.threads,
                "versions": {n: importlib.metadata.version(n) for n in ("faster-whisper", "ctranslate2", "av")}, "options": options,
            },
            "cues": cues,
        }
        whisper_tools.write_exports(out_dir, transcript, title=meta["title"]["ar"], attribution=meta["license"]["author"]["ar"], license_name=meta["license"]["name"])
        subprocess.run([sys.executable, "-I", "-X", "utf8", str(ROOT / "scripts" / "knowledge" / "build_index.py")],
                       check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"published {len(cues)} cues through {whisper_tools.timecode(cues[-1]['endMs'])}{' (final)' if final else ''}", flush=True)

    cues = []
    for segment in segments:
        cue = whisper_tools.segment_record(segment)
        if cue["text"]:
            cues.append(cue)
            if len(cues) % PUBLISH_EVERY == 0:
                publish(cues, final=False)
    if not cues:
        raise RuntimeError("No Arabic speech cues were produced")
    publish(cues, final=True)

if __name__ == "__main__":
    main()

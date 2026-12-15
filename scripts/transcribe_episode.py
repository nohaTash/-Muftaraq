"""Create local, explicitly unreviewed MUFTARAQ transcript exports."""

import argparse
import hashlib
import importlib.metadata
import json
import platform
from pathlib import Path

import av
import numpy as np
from faster_whisper import WhisperModel


def timecode(ms, separator="."):
    hours, rest = divmod(ms, 3_600_000)
    minutes, rest = divmod(rest, 60_000)
    seconds, millis = divmod(rest, 1_000)
    return f"{hours:02}:{minutes:02}:{seconds:02}{separator}{millis:03}"


def segment_record(segment):
    flags = []
    if segment.avg_logprob < -0.85:
        flags.append("low_segment_confidence")
    if segment.no_speech_prob > 0.45:
        flags.append("possible_non_speech")
    if segment.compression_ratio > 2.2:
        flags.append("possible_repetition")
    words = [
        {
            "text": word.word,
            "startMs": round(word.start * 1000),
            "endMs": round(word.end * 1000),
            "probability": round(word.probability, 4),
        }
        for word in segment.words or []
    ]
    if sum(word["probability"] < 0.4 for word in words) >= 2:
        flags.append("multiple_low_confidence_words")
    return {
        "id": f"cue-{segment.id:04}",
        "startMs": round(segment.start * 1000),
        "endMs": round(segment.end * 1000),
        "text": segment.text.strip(),
        "reviewStatus": "automatic-unreviewed",
        "flags": flags,
        "avgLogProbability": round(segment.avg_logprob, 4),
        "noSpeechProbability": round(segment.no_speech_prob, 4),
        "compressionRatio": round(segment.compression_ratio, 4),
        "words": words,
    }


def decode_mp3(audio):
    """Decode the existing mono asset to the waveform expected by Whisper."""
    resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
    pcm = bytearray()
    with av.open(str(audio), mode="r") as container:
        for frame in container.decode(audio=0):
            for output in resampler.resample(frame):
                pcm.extend(output.to_ndarray().tobytes())
    for output in resampler.resample(None):
        pcm.extend(output.to_ndarray().tobytes())
    waveform = np.frombuffer(pcm, dtype=np.int16).astype(np.float32)
    waveform /= 32768
    return waveform


def write_exports(
    output,
    transcript,
    title="الحلقة الثانية مع سيف الدين",
    attribution="ولاء، مجموعة مستخدمي ويكيميديا في مصر",
    license_name="CC BY-SA 4.0",
):
    cues = transcript["cues"]
    captions = {
        "srt": [""],
        "vtt": [
            f"WEBVTT\n\nNOTE تفريغ آلي غير مراجع. {license_name} · {attribution}\n\n"
        ],
    }
    readable = [
        f"# تفريغ آلي غير مراجع — {title}\n",
        "التوقيت بحسب ملف MP3 المحلي. تشير علامة [مراجعة مطلوبة] إلى مقطع "
        "نبّه إليه التفريغ الآلي. أسماء المتحدثين داخل النص جزء من التفريغ فقط.\n",
        f"المصدر {attribution}. {license_name}.\n",
    ]
    for index, cue in enumerate(cues, 1):
        start, end = cue["startMs"], cue["endMs"]
        label = " [مراجعة مطلوبة]" if cue["flags"] else ""
        text = cue["text"] + label
        readable.append(f"- `{timecode(start)}–{timecode(end)}` {text}")
        for kind, separator in (("srt", ","), ("vtt", ".")):
            prefix = str(index) if kind == "srt" else cue["id"]
            captions[kind].append(
                f"{prefix}\n{timecode(start, separator)} --> {timecode(end, separator)}\n{text}\n\n"
            )
    (output / "transcript.raw.json").write_text(
        json.dumps(transcript, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8"
    )
    for kind, content in captions.items():
        (output / f"transcript.raw.{kind}").write_text("".join(content).rstrip("\n") + "\n", encoding="utf-8")
    (output / "transcript.raw.md").write_text("\n".join(readable) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audio", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model-path", type=Path, required=True)
    parser.add_argument("--model-repo", default="Systran/faster-whisper-small")
    parser.add_argument("--content-id", default="CC-WMEG-02")
    parser.add_argument("--version-id", default="CC-WMEG-02-v1")
    parser.add_argument("--threads", type=int, default=8)
    args = parser.parse_args()
    if not (args.model_path / "model.bin").is_file():
        parser.error("--model-path must point to a downloaded CTranslate2 snapshot")
    args.output.mkdir(parents=True, exist_ok=True)
    options = {
        "language": "ar",
        "beam_size": 5,
        "task": "transcribe",
        "word_timestamps": True,
        "vad_filter": True,
        "vad_parameters": {"min_silence_duration_ms": 500, "speech_pad_ms": 400},
        "condition_on_previous_text": False,
    }
    model = WhisperModel(str(args.model_path), device="cpu", compute_type="int8", cpu_threads=args.threads)
    print("Model loaded, decoding audio", flush=True)
    segments, info = model.transcribe(decode_mp3(args.audio), **options)
    cues = []
    for segment in segments:
        cue = segment_record(segment)
        if cue["text"]:
            cues.append(cue)
        if len(cues) > 0 and len(cues) % 20 == 0:
            print(f"{len(cues)} cues, decoded through {timecode(cue['endMs'])}", flush=True)
    if not cues:
        raise RuntimeError("No Arabic speech cues were produced")
    with args.audio.open("rb") as audio:
        checksum = hashlib.file_digest(audio, "sha256").hexdigest()
    transcript = {
        "contentId": args.content_id,
        "sourceVersionId": args.version_id,
        "sourceFile": args.audio.name,
        "sourceSha256": checksum,
        "status": "automatic-unreviewed",
        "license": "CC-BY-SA-4.0",
        "durationMs": round(info.duration * 1000),
        "speechWithPaddingMs": round(info.duration_after_vad * 1000),
        "language": info.language,
        "model": {
            "repo": args.model_repo,
            "snapshot": args.model_path.resolve().name,
            "python": platform.python_version(),
            "device": "cpu",
            "computeType": "int8",
            "threads": args.threads,
            "versions": {name: importlib.metadata.version(name) for name in ("faster-whisper", "ctranslate2", "av")},
            "options": options,
        },
        "cues": cues,
    }
    write_exports(args.output, transcript)
    print(f"Exported {len(cues)} cues", flush=True)


if __name__ == "__main__":
    main()

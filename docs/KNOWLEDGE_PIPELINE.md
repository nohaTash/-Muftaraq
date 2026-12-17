# Adding a real episode to MUFTARAQ's knowledge layer

1. Put the audio or video in its own folder: `content-inbox/<name>/` (git-ignored).
2. Write `content-inbox/<name>/meta.json` — copy `content-inbox/commons-ep01/meta.json` and change: `contentId`, title, description, program, **licence** (name, url, author, source title, source url). Use only content you may reuse (Creative Commons or written permission).
3. Ingest (≈ 1 min of CPU per minute of audio):
   `.venv-knowledge/Scripts/python.exe -I -X utf8 scripts/knowledge/ingest_episode.py content-inbox/<name>/<file> content-inbox/<name>/meta.json`
4. Rebuild the index (all episodes): `.venv-knowledge/Scripts/python.exe -I -X utf8 scripts/knowledge/build_index.py`
5. `npm test` and `npm run test:e2e`. The episode appears in Home, Explore, the assistant and the knowledge map.

Environment (once): `py -3.13 -m venv .venv-knowledge` then `.venv-knowledge/Scripts/python.exe -m pip install --only-binary=:all: -r scripts/knowledge/requirements.txt`.
Transcripts, relations and concepts are automatic and unreviewed; the app labels them so.

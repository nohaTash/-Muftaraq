# MUFTARAQ Studio AI — local MVP integration

The existing Studio chat posts to `/api/muftaraq-ai`. The four tested Colab cells
are loaded once in order by a local Python service. They use the existing E5
vectors; only queries are embedded. No new document indexing or paid startup calls.

## Setup (Python 3.11 or 3.12)

From the repository root, create a virtual environment and install:

    python -m venv .venv-ai
    # Windows PowerShell: .\.venv-ai\Scripts\Activate.ps1
    # macOS/Linux: source .venv-ai/bin/activate
    python -m pip install -r server/ai/requirements.txt

Place the separately supplied **MUFTARAQ.db** in
`.muftaraq-private/MUFTARAQ.db`. Alternatively set `MUFTARAQ_DATABASE_PATH`.
It is intentionally not in this public repository: archive redistribution
rights have not been verified. It contains 100 episode records, 12 podcasts,
50 fictional profiles, 3,000 synthetic listening sessions, 1,670 search events
and 158 precomputed vectors.

Create a local root `.env` with these server-only settings:
    
    OPENAI_API_KEY=
    TAVILY_API_KEY=
    OPENALEX_API_KEY=
    MUFTARAQ_LLM_MODEL=gpt-6.2-sol

Use a model ID available to your OpenAI account; this is the model used in the
Colab test. Do not use VITE_ prefixes or commit any key. Rotate any exposed key.
The database, archive and audience analytics are demo-only, not live Studio data.

Terminal 1:
    
    python server/ai/app.py

Terminal 2:
    
    npm install
    npm run dev

Open the existing Studio chat in WS-DEMO. The first query can download the
multilingual-e5-large weights (~2.2 GB). Start early or pre-cache them.
Health: http://127.0.0.1:8765/health. It checks configuration, not API billing.
The Studio chat sends its existing messages; the adapter retains at most one
short prior turn per request and isolates request memory. No browser-supplied
analytics are used as evidence.

This is a **local, loopback-only demo**. The Vite development proxy connects
the existing frontend. Static production hosting/Cloudflare does not run Python.
For hosted use, deploy a separate Python service with authenticated workspace
authorization, limits, secret management and a same-origin reverse proxy.
Do not expose this demo service directly to the internet.

Adapter contract tests (no API calls):

    cd server/ai
    python -m unittest -v test_app

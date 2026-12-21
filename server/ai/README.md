# Studio Agent

Use Python 3.12 in a virtual environment and install requirements.txt. Supply OPENAI_API_KEY, TAVILY_API_KEY, OPENALEX_API_KEY and MUFTARAQ_DATABASE_PATH via the server environment or the ignored root .env. Keep the SQLite file outside the web root. The original notebook export contains credentials and must stay outside Git. Use HF_HUB_OFFLINE=1 with the preloaded multilingual E5 model.

From repository root run python server/ai/app.py and npm run dev -- --port 5186 in separate terminals. POST application/json {"ping":true} to /api/muftaraq-ai for readiness without inference. The opt-in Playwright test uses paid APIs. Set MUFTARAQ_LIVE_AI=1 and run npx playwright test studio-agent-live.spec.ts --config=playwright.agent.config.ts --project=desktop-1280.

All workspaces use the same demonstration corpus. Only session summaries are isolated by workspace and random conversation ID. They expire by bounded LRU eviction or process restart. Closing resets the client ID. Minimizing preserves it. The single Python process serializes inference and returns 429 for busy requests. A browser abort does not cancel a running provider call.

## Private team deployment after approval

1. Build with docker build -t muftaraq-agent server/ai. Run one persistent instance behind HTTPS on port 8765 with sufficient RAM for E5. Mount the database read-only at /private/MUFTARAQ.db readable by UID 10001. Inject provider keys and a random MUFTARAQ_SERVICE_TOKEN of at least 32 characters from secret storage. Never pass secrets to the frontend build.
2. In the team's Cloudflare Worker configure TEAM_HOSTNAME, ACCESS_ISSUER, ACCESS_AUDIENCE and AI_ORIGIN (HTTPS origin only, no trailing slash). Bind the same MUFTARAQ_SERVICE_TOKEN as a Worker secret. Require Cloudflare Access for the Studio and API, install rate limits, and prevent body/header logging. The route stays disabled without configuration.
3. Route the same hostname /api/muftaraq-ai to worker/index.ts before SPA fallback. With Workers Static Assets add that path to assets.run_worker_first while retaining all media routes and existing bindings. Keep team media and rights restrictions. Verify proxy time limits against slow queries. The local Vite proxy is development only.
4. Test authorized ping, unauthorized denial and one authorized chat in staging before rollout. No deployment or remote bindings are created here.

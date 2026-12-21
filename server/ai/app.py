"""Single-process adapter for the local MUFTARAQ Agent."""
import hmac
import logging
import os
import threading
from pathlib import Path
from typing import Literal
from uuid import UUID

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
import uvicorn

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
logging.disable(logging.WARNING)
import agent

token = os.getenv("MUFTARAQ_SERVICE_TOKEN", "")
if os.getenv("MUFTARAQ_PRODUCTION") == "1" and len(token) < 32:
    raise RuntimeError("Service token required")
agent.get_embedder()
lock = threading.Lock()
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


class Question(BaseModel):
    role: Literal["user"]
    text: str = Field(min_length=1, max_length=3000)


class Chat(BaseModel):
    ping: bool = False
    workspace: str = Field(default="", max_length=100)
    sessionId: UUID | None = None
    messages: list[Question] = Field(default_factory=list, max_length=1)


@app.middleware("http")
async def protect(request: Request, call_next):
    if token and not hmac.compare_digest(request.headers.get("authorization", ""), "Bearer " + token):
        return JSONResponse({}, status_code=403)
    if request.headers.get("content-type","").split(";")[0] != "application/json":
        return JSONResponse({}, status_code=415)
    try:
        response = await call_next(request)
    except Exception:
        return JSONResponse({}, status_code=502)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.post("/api/muftaraq-ai")
def chat(data: Chat):
    if not agent.LLM_CLIENT:
        raise HTTPException(503)
    if data.ping:
        return {"ready": True}
    if not data.workspace or not data.sessionId or not data.messages or not data.messages[0].text.strip():
        raise HTTPException(400)
    # The notebook owns global usage counters and a bounded LRU of session summaries.
    if not lock.acquire(timeout=15):
        raise HTTPException(429)
    try:
        result = agent.main(data.messages[0].text, session_id=f"{data.workspace}:{data.sessionId}",
                            include_sources=False)
        trace = result["trace"]
        for step in trace:
            print(step["tool"], step["status"], step.get("error",""), step.get("http_status",""))
        if result["status"].endswith("_error") or not result["answer"].strip():
            last = trace[-1] if trace else {}
            raise HTTPException(429 if last.get("http_status")==429 else
                                504 if "Timeout" in last.get("error","") else 502)
        reply = JSONResponse({"text": result["answer"], "sources": result["sources"],
                              "status": result["status"],
                              "tools": [{"tool": t["tool"], "status": t["status"]} for t in trace]})
        if any(k and k.encode() in reply.body for k in
               (agent.OPENAI_API_KEY, agent.TAVILY_API_KEY, agent.OPENALEX_API_KEY, token)):
            raise HTTPException(502)
        return reply
    finally:
        agent.API_USAGE.clear()
        lock.release()


if __name__ == "__main__":
    print("Agent ready")
    uvicorn.run(app, host="0.0.0.0" if os.getenv("MUFTARAQ_PRODUCTION")=="1" else "127.0.0.1",
                port=8765, access_log=False, log_level="error")

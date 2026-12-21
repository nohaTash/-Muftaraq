"""Local-only, demo-workspace adapter for the existing Studio AI chat."""
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock
from uuid import uuid4
import os
import logging
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
load_dotenv(HERE.parents[1] / ".env", override=False)
log = logging.getLogger(__name__)
ENGINE = {}
lock = Lock()

def load_engine():
    # Notebook cells intentionally share one namespace. Execute once per process.
    ns = {"__name__": "muftaraq_runtime", "__file__": str(HERE / "app.py")}
    for name in ("MUFTARAQ_CELL1_SQLITE.py", "MUFTARAQ_CELL2_SQLITE.py",
                 "MUFTARAQ_CELL3_RAG.py", "MUFTARAQ_CELL4_FINAL.py"):
        path = HERE / name
        exec(compile(path.read_text(encoding="utf-8"), str(path), "exec"), ns, ns)
    return ns

@asynccontextmanager
async def lifespan(app):
    ENGINE.update(load_engine())
    yield
    ENGINE.clear()

app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

class Message(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=16000)

class ChatRequest(BaseModel):
    ping: bool = False
    workspace: str = "WS-DEMO"
    locale: Literal["ar", "en"] = "ar"
    messages: list[Message] = Field(default_factory=list, max_length=100)

@app.get("/health")
def health():
    return {"ready": bool(ENGINE.get("LLM_CLIENT")), "workspace": "WS-DEMO",
            "vectors": ENGINE.get("VECTOR_COUNT", 0),
            "research": bool(ENGINE.get("OPENALEX_API_KEY")),
            "web": bool(ENGINE.get("TAVILY_API_KEY"))}

@app.post("/api/muftaraq-ai")
def chat(body: ChatRequest):
    if not ENGINE.get("LLM_CLIENT"):
        raise HTTPException(503, "AI is not configured")
    if body.ping:
        return {"ready": True}
    if body.workspace != "WS-DEMO":
        raise HTTPException(403, "AI demo data is only available in WS-DEMO")
    if not body.messages or body.messages[-1].role != "user":
        raise HTTPException(422, "Last message must be a user message")
    question = body.messages[-1].text.strip()
    if not question or len(question) > 2000:
        raise HTTPException(422, "Question must contain 1–2000 characters")
    # Stateless browser history: isolate each request, pass only one bounded prior turn.
    # Neither browser-supplied context counts nor client identity override server data.
    sid = uuid4().hex
    with lock:
        try:
            history = body.messages[:-1]
            if history:
                previous_user = next((m.text for m in reversed(history) if m.role == "user"), "")
                previous_answer = next((m.text for m in reversed(history) if m.role == "assistant"), "")
                redact = ENGINE["memory_text"]
                ENGINE["_AGENT_MEMORY"][sid] = {
                    "last_question": redact(previous_user, 200),
                    "last_focus": "",
                    "last_answer": redact(previous_answer, 400),
                }
            result = ENGINE["main"](question, session_id=sid, allow_external=True,
                                    include_sources=True, web_policy="as_needed")
            if result.get("status") in {"configuration_error", "router_error", "generation_error"}:
                raise HTTPException(503, "AI provider temporarily unavailable")
            return {"text": result["answer"], "status": result.get("status")}
        except HTTPException:
            raise
        except Exception:
            log.error("AI request failed")
            raise HTTPException(503, "AI temporarily unavailable") from None
        finally:
            ENGINE["reset_conversation_state"](sid)
            ENGINE["API_USAGE"].clear()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)

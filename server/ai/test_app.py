import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
import app

class AdapterTests(unittest.TestCase):
    def test_chat_contract_and_isolation(self):
        memory = {}
        calls = []
        def main(question, **kwargs):
            sid = kwargs["session_id"]
            calls.append((question, dict(memory.get(sid, {})), kwargs))
            return {"answer": "جواب اختبار", "status": "answered"}
        engine = {"LLM_CLIENT": object(), "VECTOR_COUNT": 158, "main": main,
                  "_AGENT_MEMORY": memory, "memory_text": lambda v, n: v[:n],
                  "reset_conversation_state": lambda sid: memory.pop(sid, None),
                  "API_USAGE": []}
        with patch.object(app, "load_engine", return_value=engine), TestClient(app.app) as c:
            self.assertEqual(c.get("/health").json()["vectors"], 158)
            self.assertEqual(c.post("/api/muftaraq-ai", json={"ping": True}).json(), {"ready": True})
            self.assertEqual(c.post("/api/muftaraq-ai", json={"workspace": "WS-001", "messages": [{"role":"user","text":"Hi"}]}).status_code, 403)
            self.assertEqual(c.post("/api/muftaraq-ai", json={}).status_code, 422)
            body = {"workspace":"WS-DEMO", "locale":"ar", "messages":[
                {"role":"user","text":"أريد حلقة عن القلق"},
                {"role":"assistant","text":"فكرة حلقة"},
                {"role":"user","text":"ومن أستضيف؟"}]}
            res = c.post("/api/muftaraq-ai", json=body)
            self.assertEqual(res.json()["text"], "جواب اختبار")
            self.assertEqual(calls[0][1]["last_question"], "أريد حلقة عن القلق")
            self.assertFalse(memory)
            self.assertEqual(c.post("/api/muftaraq-ai", json={"messages":[{"role":"user","text":"سؤال آخر"}]}).status_code, 200)
            self.assertEqual(calls[1][1], {})
            self.assertNotEqual(calls[0][2]["session_id"], calls[1][2]["session_id"])
    def test_missing_key(self):
        with patch.object(app, "load_engine", return_value={"LLM_CLIENT":None}), TestClient(app.app) as c:
            self.assertEqual(c.post("/api/muftaraq-ai", json={"ping":True}).status_code, 503)

if __name__ == "__main__":
    unittest.main()

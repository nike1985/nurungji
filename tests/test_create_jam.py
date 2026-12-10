import base64
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


CLI = Path(__file__).resolve().parents[1] / "tools" / "create_jam.py"
BASE = "https://example.test/"
PROMPT = "누룽지 몰래 간식 챙기기"
A = {"title": "간식 잠입", "subject": "작은 간식", "accent": "#F1A927", "flavor": "발끝으로 살금살금."}
B = {"title": "그릇 박자", "subject": "빈 그릇", "accent": "#AD65BC", "flavor": "한 박자씩 톡톡."}
KEY_A, KEY_B = "test-token-for-stealth", "test-token-for-rhythm"


@contextmanager
def chat_endpoint(content, status=200):
    calls = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            auth = self.headers.get("Authorization")
            request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            calls.append((self.path, auth, request))
            body = {"choices": [{"message": {"content": content}}]}
            if status != 200:
                body = {"error": {"message": f"credential rejected: {auth}"}}
            encoded = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/v1", calls
        finally:
            server.shutdown()
            thread.join()


def run_cli(endpoint_a, endpoint_b, dest, model_b="rhythm-model", model_a="stealth-model", extra=()):
    return subprocess.run(
        [sys.executable, str(CLI), PROMPT, "--model-a", model_a, "--model-b", model_b,
         "--endpoint-a", endpoint_a, "--endpoint-b", endpoint_b, "--base-url", BASE,
         "--seed", "123", "--out", str(dest), *extra],
        env={**os.environ, "JAM_API_KEY_A": KEY_A, "JAM_API_KEY_B": KEY_B, "no_proxy": "127.0.0.1"},
        text=True, encoding="utf-8", capture_output=True, timeout=10,
    )


class CreateJamTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.dest = Path(directory.name) / "게임 한 판.json"

    def test_two_models_create_the_link_and_matching_file(self):
        with chat_endpoint(json.dumps(A)) as (url_a, calls_a), chat_endpoint(json.dumps(B)) as (url_b, calls_b):
            result = run_cli(url_a, url_b, self.dest)
        self.assertEqual(result.returncode, 0, result.stderr)
        for calls, model, key, role in [
            (calls_a, "stealth-model", KEY_A, "잠입"), (calls_b, "rhythm-model", KEY_B, "리듬"),
        ]:
            self.assertEqual(len(calls), 1)
            path, auth, data = calls[0]
            self.assertEqual((path, auth, data["model"]), ("/v1/chat/completions", "Bearer " + key, model))
            messages = {m["role"]: m["content"] for m in data["messages"]}
            self.assertEqual(messages["user"], PROMPT)
            self.assertIn(role, messages["system"])
        self.assertNotEqual(calls_a[0][2]["messages"], calls_b[0][2]["messages"])
        link = result.stdout.rstrip("\r\n")
        self.assertTrue(link.startswith(BASE + "#jam="))
        token = link.split("#jam=", 1)[1]
        self.assertRegex(token, r"^[a-zA-Z0-9_-]+$")
        packed = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4)).decode("utf-8")
        expected = {"v": 1, "prompt": PROMPT, "seed": 123, "stealth": A, "rhythm": B,
                    "authors": {"stealth": "stealth-model", "rhythm": "rhythm-model"}}
        self.assertEqual(json.loads(packed), expected)
        self.assertEqual(json.loads(self.dest.read_text(encoding="utf-8")), expected)

    def test_public_aliases_and_private_identifiers(self):
        model_a = "/home/private/models/qwen.gguf"
        model_b = "https://private.example/model"
        cases = [
            ((), {"stealth": "모델 A", "rhythm": "모델 B"}),
            (("--author-a", "Qwen 3", "--author-b", "리듬 작가"), {"stealth": "Qwen 3", "rhythm": "리듬 작가"}),
            (("--author-a", "x\ny", "--author-b", KEY_A), {"stealth": "모델 A", "rhythm": "모델 B"}),
            (("--author-a", "🥁" * 51, "--author-b", "https://private.example"), {"stealth": "모델 A", "rhythm": "모델 B"}),
        ]
        for extra, authors in cases:
            with self.subTest(authors=authors), chat_endpoint(json.dumps(A)) as (a, calls_a), chat_endpoint(json.dumps(B)) as (b, calls_b):
                result = run_cli(a, b, self.dest, model_b=model_b, model_a=model_a, extra=extra)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(calls_a[0][2]["model"], model_a)
                self.assertEqual(calls_b[0][2]["model"], model_b)
                token = result.stdout.strip().split("#jam=", 1)[1]
                raw = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4)).decode("utf-8")
                self.assertEqual(json.loads(raw)["authors"], authors)
                for private in (model_a, model_b, KEY_A, KEY_B):
                    self.assertNotIn(private, raw + result.stderr)

    def test_second_failure_preserves_existing_file_and_credentials(self):
        self.dest.write_bytes(b"keep original")
        cases = [
            ("HTTP error", "", 403),
            ("missing fields", json.dumps({"title": "미완성"}), 200),
            ("extra field", json.dumps(dict(B, script="custom code")), 200),
            ("invalid color", json.dumps(dict(B, accent="red")), 200),
            ("long subject", json.dumps(dict(B, subject="🪘" * 13)), 200),
            ("echoed credential", json.dumps(dict(B, flavor=KEY_B)), 200),
        ]
        for case, content, status in cases:
            with self.subTest(case=case):
                with chat_endpoint(json.dumps(A)) as (url_a, calls_a), chat_endpoint(content, status) as (url_b, calls_b):
                    result = run_cli(url_a, url_b, self.dest)
                self.assertEqual((len(calls_a), len(calls_b)), (1, 1))
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")
                self.assertTrue(result.stderr.strip())
                for private in (KEY_A, KEY_B, "#jam="):
                    self.assertNotIn(private, result.stderr)
                self.assertEqual(self.dest.read_bytes(), b"keep original")

    def test_same_configuration_is_rejected_before_any_call(self):
        with chat_endpoint(json.dumps(A)) as (url, calls):
            result = run_cli(url, url, self.dest, model_b="stealth-model")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(calls, [])
        self.assertEqual(result.stdout, "")
        self.assertFalse(self.dest.exists())


if __name__ == "__main__":
    unittest.main()

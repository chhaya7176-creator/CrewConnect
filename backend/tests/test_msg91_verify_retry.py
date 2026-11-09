# Unit tests: _verify_msg91_access_token retries up to 3x on httpx timeout/network errors (no real MSG91 calls)
import asyncio
import os
import sys

import httpx
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server  # noqa: E402

MOBILE = "9812345678"


class _Resp:
    def __init__(self, payload):
        import json
        self.status_code = 200
        self.text = json.dumps(payload)
        self.content = self.text.encode()
        self._p = payload

    def json(self):
        return self._p


def _patch(monkeypatch, behaviours):
    calls = {"n": 0}

    async def fake_post(self, url, *a, **kw):
        i = calls["n"]
        calls["n"] += 1
        b = behaviours[min(i, len(behaviours) - 1)]
        if isinstance(b, Exception):
            raise b
        return _Resp(b)

    async def fast_sleep(*_a, **_k):
        return None

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    monkeypatch.setattr(server.asyncio, "sleep", fast_sleep)
    return calls


def test_retry_two_timeouts_then_success(monkeypatch):
    calls = _patch(monkeypatch, [httpx.ConnectTimeout("t"), httpx.ConnectTimeout("t"),
                                 {"type": "success", "message": f"91{MOBILE}"}])
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "tok")) is True
    assert calls["n"] == 3


def test_three_timeouts_returns_false(monkeypatch):
    calls = _patch(monkeypatch, [httpx.ConnectTimeout("t")])
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "tok")) is False
    assert calls["n"] == 3


def test_network_error_then_success(monkeypatch):
    calls = _patch(monkeypatch, [httpx.ConnectError("x"), {"type": "success", "message": f"91{MOBILE}"}])
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "tok")) is True
    assert calls["n"] == 2


def test_no_retry_on_error_response(monkeypatch):
    calls = _patch(monkeypatch, [{"type": "error", "message": "invalid"}])
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "tok")) is False
    assert calls["n"] == 1


def test_identifier_mismatch(monkeypatch):
    _patch(monkeypatch, [{"type": "success", "message": "919000000000"}])
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "tok")) is False


def test_empty_token():
    assert asyncio.run(server._verify_msg91_access_token(MOBILE, "")) is False

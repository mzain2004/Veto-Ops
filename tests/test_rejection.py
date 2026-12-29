"""Tests for refusing a request, and for what an operator sees before deciding."""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect

from app import dependencies
from app.config import get_settings
from app.database.migrations import migrate
from app.execution.base import ExecutionEngine
from app.execution.models import ExecutionContext, ExecutionResult
from app.main import app
from app.pending_store import PendingRequestStore

CALL = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
        "name": "kubectl_delete",
        "arguments": {
            "namespace": "shop",
            "resource_type": "deployment",
            "resource_name": "checkout",
        },
    },
}


class RecordingEngine(ExecutionEngine):
    def __init__(self) -> None:
        self.ran: list[bytes] = []

    async def execute(
        self,
        payload_bytes: bytes,
        headers: dict[str, str],
        context: ExecutionContext | None = None,
    ) -> ExecutionResult:
        self.ran.append(payload_bytes)
        return ExecutionResult(
            success=True,
            status_code=200,
            headers={},
            body=b"{}",
            backend="test",
            latency_ms=1,
        )


@pytest.fixture
def engine():
    recording = RecordingEngine()
    app.dependency_overrides[dependencies.get_execution_engine] = lambda: recording
    app.dependency_overrides[dependencies.get_pending_store] = PendingRequestStore
    yield recording
    app.dependency_overrides.clear()


@pytest.fixture
def client(engine) -> TestClient:
    return TestClient(app)


def suspend(client: TestClient) -> str:
    response = client.post("/", json=CALL)
    assert response.status_code == 202
    return str(response.json()["nonce"])


def test_a_rejected_request_never_runs(client, engine):
    nonce = suspend(client)
    rejected = client.post(
        "/approve/reject", json={"nonce": nonce, "reason": "Wrong cluster"}
    )
    assert rejected.status_code == 200
    assert client.post("/approve/", json={"nonce": nonce}).status_code == 409
    assert engine.ran == []
    assert client.get("/approve/pending").json() == []


def test_only_the_first_decision_counts(client):
    nonce = suspend(client)
    assert client.post("/approve/", json={"nonce": nonce}).status_code == 200
    again = client.post("/approve/reject", json={"nonce": nonce})
    assert again.status_code == 409
    assert "already been decided" in again.json()["detail"]


def test_an_unknown_request_cannot_be_rejected(client):
    assert client.post("/approve/reject", json={"nonce": "x"}).status_code == 409


def test_operators_see_exactly_what_would_run(client, engine):
    nonce = suspend(client)
    [pending] = client.get("/approve/pending").json()
    assert json.loads(pending["payload"]) == CALL
    client.post("/approve/", json={"nonce": nonce})
    assert engine.ran == [pending["payload"].encode()]


def test_decisions_survive_cleanup(client):
    refused, approved = suspend(client), suspend(client)
    client.post("/approve/reject", json={"nonce": refused, "reason": "Wrong cluster"})
    client.post("/approve/", json={"nonce": approved})
    client.post("/approve/cleanup")

    decisions = client.get("/approve/decisions").json()
    assert [(d["outcome"], d["reason"]) for d in decisions] == [
        ("completed", None),
        ("rejected", "Wrong cluster"),
    ]
    assert decisions[1]["decided_by"] == "anonymous_admin"
    assert decisions[1]["resource"] == "deployment/checkout"


def test_runs_are_recorded_in_the_history(client):
    client.post("/approve/", json={"nonce": suspend(client)})
    [run] = client.get("/approve/history").json()
    assert (run["status"], run["http_status"], run["backend"]) == (
        "completed",
        200,
        "test",
    )


def test_me_says_what_the_caller_may_do(client):
    me = client.get("/approve/me").json()
    assert me["role"] == "administrator"
    assert "approve_request" in me["permissions"]


def test_a_new_database_gets_its_tables(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'new.db'}"
    monkeypatch.setattr(get_settings(), "database_url", url)
    migrate()
    migrate()  # Every start runs it, so a second time must be harmless
    columns = {
        c["name"] for c in inspect(create_engine(url)).get_columns("pending_requests")
    }
    assert "rejected_by" in columns


def test_polling_does_not_fill_the_audit_log(client, monkeypatch):
    from app.database.bootstrap import bootstrap_database
    from app.database.connection import SessionLocal

    settings = get_settings()
    monkeypatch.setattr(settings, "auth_enabled", True)
    monkeypatch.setattr(settings, "default_admin_apikey", "a-key-for-this-test")
    with SessionLocal() as db:
        bootstrap_database(db)
        db.commit()

    headers = {"Authorization": "Api-Key a-key-for-this-test"}
    for _ in range(3):
        assert client.get("/approve/pending", headers=headers).status_code == 200
    events = client.get("/approve/audit", headers=headers).json()
    names = [event["event_type"] for event in events]
    assert names.count("OperatorAuthenticated") == 1

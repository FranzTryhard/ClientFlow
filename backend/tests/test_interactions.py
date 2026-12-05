from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client() -> Generator[TestClient]:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection: object, _connection_record: object) -> None:
        cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator[Session]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        test_client.post(
            "/api/v1/auth/register",
            json={"email": "tester@example.com", "password": "password123", "name": "Tester"},
        )
        login = test_client.post(
            "/api/v1/auth/login",
            json={"email": "tester@example.com", "password": "password123"},
        )
        token = login.json().get("access_token")
        if token:
            test_client.headers.update({"Authorization": f"Bearer {token}"})
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_create_list_filter_and_delete_interactions(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Ada Lovelace", "email": "ada@example.com"},
    ).json()
    cid = customer["id"]

    call_res = client.post(
        f"/api/v1/customers/{cid}/interactions",
        json={
            "interaction_type": "call",
            "summary": "  Discovery call  ",
            "details": "Discussed CRM onboarding timeline.",
        },
    )
    assert call_res.status_code == 201
    created_call = call_res.json()
    assert created_call["customer_id"] == cid
    assert created_call["interaction_type"] == "call"
    assert created_call["summary"] == "Discovery call"

    note_res = client.post(
        f"/api/v1/customers/{cid}/interactions",
        json={"interaction_type": "note", "summary": "Send proposal"},
    )
    assert note_res.status_code == 201

    all_res = client.get(f"/api/v1/customers/{cid}/interactions")
    assert all_res.status_code == 200
    assert all_res.json()["total"] == 2

    filtered_res = client.get(
        f"/api/v1/customers/{cid}/interactions",
        params={"type": "call"},
    )
    assert filtered_res.status_code == 200
    assert filtered_res.json()["total"] == 1
    assert filtered_res.json()["items"][0]["id"] == created_call["id"]

    delete_res = client.delete(f"/api/v1/customers/{cid}/interactions/{created_call['id']}")
    assert delete_res.status_code == 204

    missing_res = client.delete(f"/api/v1/customers/{cid}/interactions/{created_call['id']}")
    assert missing_res.status_code == 404


def test_interactions_require_existing_customer(client: TestClient) -> None:
    list_res = client.get("/api/v1/customers/999/interactions")
    assert list_res.status_code == 404

    create_res = client.post(
        "/api/v1/customers/999/interactions",
        json={"interaction_type": "note", "summary": "Orphan note"},
    )
    assert create_res.status_code == 404


def test_deleting_customer_cascades_interactions(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Grace Hopper", "email": "grace@example.com"},
    ).json()
    cid = customer["id"]

    client.post(
        f"/api/v1/customers/{cid}/interactions",
        json={"interaction_type": "meeting", "summary": "Kickoff"},
    )

    del_customer = client.delete(f"/api/v1/customers/{cid}")
    assert del_customer.status_code == 204

    assert client.get(f"/api/v1/customers/{cid}/interactions").status_code == 404

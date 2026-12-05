from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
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


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_create_and_list_customers(client: TestClient) -> None:
    create_res = client.post(
        "/api/v1/customers",
        json={
            "name": "  Ada Lovelace ",
            "email": "Ada@Example.com",
            "company": "Analytical Engines",
            "phone": "+1 555-0100",
            "status": "active",
            "notes": "Key technical contact",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"] == 1
    assert created["name"] == "Ada Lovelace"
    assert created["email"] == "ada@example.com"
    assert created["status"] == "active"

    list_res = client.get("/api/v1/customers")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["email"] == "ada@example.com"


def test_duplicate_email_returns_conflict(client: TestClient) -> None:
    payload = {"name": "Grace Hopper", "email": "grace@example.com"}
    first = client.post("/api/v1/customers", json=payload)
    assert first.status_code == 201

    duplicate = client.post("/api/v1/customers", json=payload)
    assert duplicate.status_code == 409


def test_search_filter_update_and_delete(client: TestClient) -> None:
    c1 = client.post(
        "/api/v1/customers",
        json={"name": "Alice", "email": "alice@acme.com", "company": "Acme", "status": "lead"},
    ).json()
    client.post(
        "/api/v1/customers",
        json={"name": "Bob", "email": "bob@globex.com", "company": "Globex", "status": "active"},
    )

    search_res = client.get("/api/v1/customers", params={"search": "acme"})
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1

    status_res = client.get("/api/v1/customers", params={"status": "active"})
    assert status_res.status_code == 200
    assert status_res.json()["items"][0]["name"] == "Bob"

    patch_res = client.patch(
        f"/api/v1/customers/{c1['id']}",
        json={"status": "active", "notes": "Converted"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "active"
    assert patch_res.json()["notes"] == "Converted"

    delete_res = client.delete(f"/api/v1/customers/{c1['id']}")
    assert delete_res.status_code == 204

    missing_res = client.get(f"/api/v1/customers/{c1['id']}")
    assert missing_res.status_code == 404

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


def test_customer_soft_delete_and_restore(client: TestClient) -> None:
    create = client.post("/api/v1/customers", json={"name": "Acme", "email": "acme@example.com"})
    assert create.status_code == 201
    cid = create.json()["id"]

    delete = client.delete(f"/api/v1/customers/{cid}")
    assert delete.status_code == 204

    get_deleted = client.get(f"/api/v1/customers/{cid}")
    assert get_deleted.status_code == 404

    listed = client.get("/api/v1/customers")
    assert all(c["id"] != cid for c in listed.json()["items"])

    restore = client.post(f"/api/v1/customers/{cid}/restore")
    assert restore.status_code == 200
    assert restore.json()["id"] == cid

    get_restored = client.get(f"/api/v1/customers/{cid}")
    assert get_restored.status_code == 200


def test_deal_soft_delete_and_restore(client: TestClient) -> None:
    cust = client.post("/api/v1/customers", json={"name": "Acme", "email": "acme@example.com"})
    cid = cust.json()["id"]
    deal = client.post(
        "/api/v1/deals",
        json={"customer_id": cid, "title": "Big deal", "amount": "1000.00", "stage": "qualified"},
    )
    assert deal.status_code == 201
    did = deal.json()["id"]

    assert client.delete(f"/api/v1/deals/{did}").status_code == 204
    assert client.get(f"/api/v1/deals/{did}").status_code == 404
    assert client.post(f"/api/v1/deals/{did}/restore").status_code == 200
    assert client.get(f"/api/v1/deals/{did}").status_code == 200


def test_task_soft_delete_and_restore(client: TestClient) -> None:
    cust = client.post("/api/v1/customers", json={"name": "Acme", "email": "acme@example.com"})
    cid = cust.json()["id"]
    task = client.post(
        "/api/v1/tasks",
        json={"customer_id": cid, "title": "Follow up", "status": "pending"},
    )
    assert task.status_code == 201
    tid = task.json()["id"]

    assert client.delete(f"/api/v1/tasks/{tid}").status_code == 204
    assert client.get(f"/api/v1/tasks/{tid}").status_code == 404
    assert client.post(f"/api/v1/tasks/{tid}/restore").status_code == 200
    assert client.get(f"/api/v1/tasks/{tid}").status_code == 200
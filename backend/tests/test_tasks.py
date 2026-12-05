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


def test_create_list_filter_update_and_delete_tasks(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Ada Lovelace", "email": "ada@example.com", "company": "Analytical"},
    ).json()
    cid = customer["id"]

    deal = client.post(
        "/api/v1/deals",
        json={"customer_id": cid, "title": "Annual License", "amount": "1000.00"},
    ).json()
    did = deal["id"]

    create_res = client.post(
        "/api/v1/tasks",
        json={
            "title": "  Call Ada about renewal  ",
            "description": "Discuss pricing.",
            "due_date": "2026-12-31",
            "status": "pending",
            "customer_id": cid,
            "deal_id": did,
        },
    )
    assert create_res.status_code == 201
    task = create_res.json()
    assert task["title"] == "Call Ada about renewal"
    assert task["status"] == "pending"
    assert task["customer"]["name"] == "Ada Lovelace"
    assert task["deal"]["title"] == "Annual License"

    # standalone task (no customer/deal)
    standalone = client.post("/api/v1/tasks", json={"title": "Review pipeline"}).json()
    assert standalone["customer_id"] is None
    assert standalone["deal_id"] is None

    list_res = client.get(
        "/api/v1/tasks",
        params={"status": "pending", "customer_id": cid, "search": "renewal"},
    )
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    patch_res = client.patch(
        f"/api/v1/tasks/{task['id']}",
        json={"status": "done", "title": "Call Ada (done)"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "done"
    assert patch_res.json()["title"] == "Call Ada (done)"

    del_res = client.delete(f"/api/v1/tasks/{task['id']}")
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/tasks/{task['id']}").status_code == 404


def test_task_validation_and_missing_links(client: TestClient) -> None:
    missing_customer = client.post(
        "/api/v1/tasks",
        json={"title": "Ghost Task", "customer_id": 999},
    )
    assert missing_customer.status_code == 404

    customer = client.post(
        "/api/v1/customers",
        json={"name": "Grace Hopper", "email": "grace@example.com"},
    ).json()

    bad_status = client.post(
        "/api/v1/tasks",
        json={"title": "Bad Status", "customer_id": customer["id"], "status": "unknown"},
    )
    assert bad_status.status_code == 422

    blank_title = client.post(
        "/api/v1/tasks",
        json={"title": "   ", "customer_id": customer["id"]},
    )
    assert blank_title.status_code == 422


def test_deleting_customer_cascades_tasks(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Alan Turing", "email": "alan@example.com"},
    ).json()
    task = client.post(
        "/api/v1/tasks",
        json={"title": "Crypto Audit", "customer_id": customer["id"]},
    ).json()

    assert client.delete(f"/api/v1/customers/{customer['id']}").status_code == 204
    assert client.get(f"/api/v1/tasks/{task['id']}").status_code == 404


def test_deleting_deal_cascades_tasks(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Marie Curie", "email": "marie@example.com"},
    ).json()
    deal = client.post(
        "/api/v1/deals",
        json={"customer_id": customer["id"], "title": "Radium Deal", "amount": "5000.00"},
    ).json()
    task = client.post(
        "/api/v1/tasks",
        json={"title": "Follow up", "deal_id": deal["id"]},
    ).json()

    assert client.delete(f"/api/v1/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/v1/tasks/{task['id']}").status_code == 404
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


def test_create_list_filter_update_and_delete_deals(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Ada Lovelace", "email": "ada@example.com", "company": "Analytical"},
    ).json()
    cid = customer["id"]

    create_res = client.post(
        "/api/v1/deals",
        json={
            "customer_id": cid,
            "title": "  Annual Enterprise License ",
            "amount": "12500.50",
            "stage": "proposal",
            "expected_close_date": "2026-12-31",
            "notes": "Waiting on procurement.",
        },
    )
    assert create_res.status_code == 201
    deal = create_res.json()
    assert deal["title"] == "Annual Enterprise License"
    assert deal["amount"] == "12500.50"
    assert deal["stage"] == "proposal"
    assert deal["customer"]["name"] == "Ada Lovelace"

    list_res = client.get("/api/v1/deals", params={"stage": "proposal", "search": "Analytical"})
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    patch_res = client.patch(
        f"/api/v1/deals/{deal['id']}",
        json={"stage": "won", "amount": "15000.00"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["stage"] == "won"
    assert patch_res.json()["amount"] == "15000.00"

    del_res = client.delete(f"/api/v1/deals/{deal['id']}")
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/deals/{deal['id']}").status_code == 404


def test_deal_validation_and_missing_customer(client: TestClient) -> None:
    missing_customer = client.post(
        "/api/v1/deals",
        json={"customer_id": 999, "title": "Ghost Deal", "amount": "100.00"},
    )
    assert missing_customer.status_code == 404

    customer = client.post(
        "/api/v1/customers",
        json={"name": "Grace Hopper", "email": "grace@example.com"},
    ).json()

    negative_amount = client.post(
        "/api/v1/deals",
        json={"customer_id": customer["id"], "title": "Bad Amount", "amount": "-50.00"},
    )
    assert negative_amount.status_code == 422

    bad_stage = client.post(
        "/api/v1/deals",
        json={"customer_id": customer["id"], "title": "Bad Stage", "stage": "unknown"},
    )
    assert bad_stage.status_code == 422


def test_deleting_customer_cascades_deals(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Alan Turing", "email": "alan@example.com"},
    ).json()
    deal = client.post(
        "/api/v1/deals",
        json={"customer_id": customer["id"], "title": "Crypto Audit", "amount": "5000.00"},
    ).json()

    assert client.delete(f"/api/v1/customers/{customer['id']}").status_code == 204
    assert client.get(f"/api/v1/deals/{deal['id']}").status_code == 404

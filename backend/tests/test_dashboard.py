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


def test_dashboard_summary(client: TestClient) -> None:
    customer = client.post(
        "/api/v1/customers",
        json={"name": "Ada Lovelace", "email": "ada@example.com", "status": "active"},
    ).json()
    cid = customer["id"]

    client.post(
        "/api/v1/deals",
        json={"customer_id": cid, "title": "License", "amount": "5000.00", "stage": "proposal"},
    )

    client.post(
        "/api/v1/tasks",
        json={
            "title": "Follow up",
            "customer_id": cid,
            "due_date": "2020-01-01",
            "status": "pending",
        },
    )

    client.post(
        f"/api/v1/customers/{cid}/interactions",
        json={"interaction_type": "call", "summary": "Intro call"},
    )

    res = client.get("/api/v1/dashboard/summary")
    assert res.status_code == 200
    data = res.json()
    assert data["customers"]["total"] == 1
    assert data["customers"]["by_status"]["active"] == 1
    assert data["deals"]["total"] == 1
    assert data["deals"]["open_count"] == 1
    assert data["deals"]["open_value"] == "5000.00"
    assert data["deals"]["by_stage"]["proposal"] == 1
    assert data["tasks"]["total"] == 1
    assert data["tasks"]["pending"] == 1
    assert data["tasks"]["overdue"] == 1
    assert len(data["recent_activity"]) == 1
    assert len(data["recent_deals"]) == 1
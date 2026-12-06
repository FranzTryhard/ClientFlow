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
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_register_and_login(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "a@b.com", "password": "password123", "name": "A"},
    )
    assert r.status_code == 201
    assert "access_token" in r.json()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "a@b.com", "password": "password123"},
    )
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_login_wrong_password(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "a@b.com", "password": "password123", "name": "A"},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "a@b.com", "password": "wrongpass"},
    )
    assert login.status_code == 401


def test_forgot_and_reset_password(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": "a@b.com", "password": "password123", "name": "A"},
    )
    forgot = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "a@b.com"},
    )
    assert forgot.status_code == 200
    token = forgot.json().get("reset_token")
    assert token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": token, "new_password": "newpassword123"},
    )
    assert reset.status_code == 200

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "a@b.com", "password": "newpassword123"},
    )
    assert login.status_code == 200


def test_reset_invalid_token(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "bogus", "new_password": "newpassword123"},
    )
    assert r.status_code == 400


def test_me_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/auth/me")
    assert r.status_code == 401

def test_email_verification_flow(client: TestClient) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "v@b.com", "password": "password123", "name": "V"},
    )
    assert reg.status_code == 201

    resend = client.post("/api/v1/auth/resend-verification", json={"email": "v@b.com"})
    assert resend.status_code == 200
    token = resend.json().get("verification_token")
    assert token

    verify = client.get("/api/v1/auth/verify-email", params={"token": token})
    assert verify.status_code == 200
    assert verify.json()["status"] == "ok"

    bad = client.get("/api/v1/auth/verify-email", params={"token": "bogus"})
    assert bad.status_code == 400

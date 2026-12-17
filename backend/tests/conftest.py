import os

# Point the app at the test database before anything imports app.config.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://ssp_user:ssp_password@localhost:5432/smart_study_planner_test",
)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import models  # noqa: F401
from app.database import Base, engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def create_schema():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def clean_tables():
    yield
    with engine.begin() as conn:
        table_names = ", ".join(t.name for t in Base.metadata.sorted_tables)
        conn.execute(text(f"TRUNCATE {table_names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def make_user(client: TestClient, email: str = "student@example.com") -> TestClient:
    """Register a user and return a client that sends their token."""
    res = client.post("/api/auth/register", json={"full_name": "Test Student", "email": email, "password": "secret123"})
    token = res.json()["access_token"]
    authed = TestClient(app)
    authed.headers["Authorization"] = f"Bearer {token}"
    return authed


@pytest.fixture
def api(client) -> TestClient:
    return make_user(client)

import os

os.environ["JWT_SECRET"] = "test-secret"
os.environ["DATABASE_URL"] = "sqlite://"  # base en mémoire

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool

from app import db as db_module
from app.db import Base
from app.main import app


@pytest.fixture()
def sent(monkeypatch):
    """Remplace l'appel HTTP à notification-service par une liste."""
    calls = []
    monkeypatch.setattr("app.main.send_notification",
                        lambda user_id, type_, message, loan_id=None: calls.append((user_id, type_)) or True)
    return calls


@pytest.fixture()
def client(sent):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False)

    def override():
        s = TestSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[db_module.get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def token(sub="2", role="member"):
    return {"Authorization": "Bearer " + jwt.encode({"sub": sub, "role": role}, "test-secret", algorithm="HS256")}


ADMIN = token("1", "admin")
MEMBER = token("2")
OTHER = token("3")

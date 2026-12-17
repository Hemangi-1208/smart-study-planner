USER = {"full_name": "Test Student", "email": "Student@Example.com", "password": "secret123"}


def register(client, **overrides):
    return client.post("/api/auth/register", json={**USER, **overrides})


def test_register_returns_token_and_user(client):
    res = register(client)
    assert res.status_code == 201
    body = res.json()
    assert body["access_token"]
    assert body["token_type"] == "bearer"
    assert body["user"]["full_name"] == "Test Student"
    assert body["user"]["email"] == "student@example.com"  # normalised to lowercase
    assert "hashed_password" not in body["user"]


def test_register_duplicate_email_case_insensitive(client):
    register(client)
    res = register(client, email="STUDENT@example.com")
    assert res.status_code == 409


def test_register_validation(client):
    assert register(client, password="123").status_code == 422
    assert register(client, email="not-an-email").status_code == 422
    assert register(client, full_name="   ").status_code == 422


def test_login_success(client):
    register(client)
    res = client.post("/api/auth/login", json={"email": "student@example.com", "password": "secret123"})
    assert res.status_code == 200
    assert res.json()["user"]["email"] == "student@example.com"


def test_login_wrong_password_and_unknown_email(client):
    register(client)
    bad_pw = client.post("/api/auth/login", json={"email": USER["email"], "password": "wrongpass"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "secret123"})
    assert bad_pw.status_code == unknown.status_code == 401
    assert bad_pw.json()["detail"] == unknown.json()["detail"]  # don't reveal which emails exist


def test_me_requires_valid_token(client):
    token = register(client).json()["access_token"]
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401
    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["email"] == "student@example.com"


def test_delete_account(client):
    from sqlalchemy import func, select

    from app.database import SessionLocal
    from app.models import Subject, Topic
    from tests.conftest import make_user

    token = register(client).json()["access_token"]
    auth = {"Authorization": f"Bearer {token}"}
    subject = client.post("/api/subjects", headers=auth, json={
        "name": "DBMS", "examDate": "2099-01-01", "weightage": 30, "targetScore": 80}).json()
    client.post("/api/topics", headers=auth, json={
        "subjectId": subject["id"], "name": "SQL", "difficulty": "Easy", "estimatedHours": 2})
    other = make_user(client, "other@example.com")
    other.post("/api/subjects", json={"name": "Other", "examDate": "2099-01-01", "weightage": 10, "targetScore": 50})

    # needs login and the correct password
    assert client.request("DELETE", "/api/auth/me", json={"password": "secret123"}).status_code == 401
    assert client.request("DELETE", "/api/auth/me", headers=auth, json={"password": "wrongpass"}).status_code == 403
    assert client.get("/api/auth/me", headers=auth).status_code == 200

    assert client.request("DELETE", "/api/auth/me", headers=auth, json={"password": "secret123"}).status_code == 204

    # account is gone: token stops working, can't log in, email can be registered again
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    assert client.post("/api/auth/login", json={"email": USER["email"], "password": "secret123"}).status_code == 401
    # their data is gone, the other user's is untouched
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Topic)) == 0
        assert db.scalars(select(Subject.name)).all() == ["Other"]
    assert register(client).status_code == 201


def test_update_account(client):
    from tests.conftest import make_user

    auth = {"Authorization": f"Bearer {register(client).json()['access_token']}"}
    patch = lambda body: client.patch("/api/auth/me", headers=auth, json=body)

    # name can change without a password
    res = patch({"full_name": "  New Name  "})
    assert res.status_code == 200 and res.json()["full_name"] == "New Name"
    assert patch({"full_name": "   "}).status_code == 422

    # email/password changes need the current password
    assert patch({"email": "new@example.com"}).status_code == 403
    assert patch({"new_password": "newpass1", "current_password": "wrongpass"}).status_code == 403
    make_user(client, "taken@example.com")
    assert patch({"email": "TAKEN@example.com", "current_password": "secret123"}).status_code == 409
    assert patch({"new_password": "123", "current_password": "secret123"}).status_code == 422

    res = patch({"email": "New@Example.com", "new_password": "newpass1", "current_password": "secret123"})
    assert res.status_code == 200 and res.json()["email"] == "new@example.com"

    # old login stops working, new one works, existing token stays valid
    assert client.post("/api/auth/login", json={"email": USER["email"], "password": "secret123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "new@example.com", "password": "secret123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "new@example.com", "password": "newpass1"}).status_code == 200
    assert client.get("/api/auth/me", headers=auth).json()["full_name"] == "New Name"

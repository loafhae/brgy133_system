import pytest
from app.dependencies import session_cookie_name
from app.models.user import User
from app.services.auth_service import hash_password


def create_test_user(db, username="testresident", email="resident@example.com", password="Password123!", role="resident", is_active=True, is_approved=1):
    user = User(
        username=username,
        email=email,
        password=hash_password(password),
        roles=role,
        is_active=is_active,
        is_approved=is_approved,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_login_with_username_success(client, db):
    user = create_test_user(db)
    response = client.post(
        "/api/auth/login",
        json={"username": user.username, "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "bearer"
    assert data["access_token"] is not None
    assert data["user_id"] == user.user_id
    assert data["role"] == "resident"


def test_login_with_email_in_username_field(client, db):
    user = create_test_user(db, username="res123", email="resident@domain.ph")
    response = client.post(
        "/api/auth/login",
        json={"username": "resident@domain.ph", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["access_token"] is not None
    assert data["user_id"] == user.user_id


def test_login_with_email_case_insensitive_and_whitespace(client, db):
    user = create_test_user(db, username="res456", email="resident456@domain.ph")
    response = client.post(
        "/api/auth/login",
        json={"username": "  RESIDENT456@Domain.PH  ", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["access_token"] is not None
    assert data["user_id"] == user.user_id


def test_login_with_email_field_in_payload(client, db):
    user = create_test_user(db, username="flutteruser", email="flutter@domain.ph")
    response = client.post(
        "/api/auth/login",
        json={"email": "flutter@domain.ph", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["access_token"] is not None
    assert data["user_id"] == user.user_id


def test_login_with_email_wrong_password_returns_401(client, db):
    create_test_user(db, username="res789", email="res789@domain.ph")
    response = client.post(
        "/api/auth/login",
        json={"username": "res789@domain.ph", "password": "WrongPassword!"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect username or password"


def test_login_with_nonexistent_email_returns_401(client, db):
    response = client.post(
        "/api/auth/login",
        json={"username": "nobody@nowhere.com", "password": "Password123!"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect username or password"


def test_login_with_email_role_restriction(client, db):
    create_test_user(db, username="res_only", email="resident_only@domain.ph", role="resident")
    response = client.post(
        "/api/auth/login",
        json={"username": "resident_only@domain.ph", "password": "Password123!", "required_role": "super_admin"},
    )
    assert response.status_code == 403
    assert "Administrator privileges" in response.json()["detail"]


def test_login_web_client_sets_cookie(client, db):
    user = create_test_user(db, username="adminuser", email="admin@brgy133.gov", role="super_admin")
    response = client.post(
        "/api/auth/login",
        headers={"x-session-client": "web"},
        json={"username": "admin@brgy133.gov", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["token_type"] == "cookie"
    assert data["access_token"] is None
    assert data["user_id"] == user.user_id
    assert session_cookie_name() in response.cookies

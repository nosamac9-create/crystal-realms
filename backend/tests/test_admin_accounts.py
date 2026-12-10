"""FR15.10: the Admin creates Admin and Instructor accounts. Also the role checks."""

from tests.conftest import PASSWORD

OMAR = {"name": "Dr. Omar Basri", "email": "omar@uj.edu.sa", "role": "instructor", "password": PASSWORD}


def test_admin_creates_an_instructor_who_can_log_in(client, admin):
    answer = client.post("/admin/accounts", json=OMAR, headers=admin)
    assert answer.json()["user"]["role"] == "instructor"
    assert client.post("/accounts/login", json={"email": "omar@uj.edu.sa", "password": PASSWORD}).status_code == 200


def test_admin_creates_another_admin(client, admin):
    answer = client.post("/admin/accounts", json={**OMAR, "role": "admin"}, headers=admin)
    assert answer.json()["user"]["role"] == "admin"


def test_create_account_checks_every_field(client, admin):
    errors = client.post("/admin/accounts", json={"name": "", "email": "admin@uj.edu.sa", "role": "player", "password": "short"}, headers=admin).json()["errors"]
    assert set(errors) == {"name", "email", "role", "password"}
    assert "already uses" in errors["email"]


def test_only_an_admin_reaches_the_admin_routes(client, instructor, player):
    assert client.post("/admin/accounts", json=OMAR).status_code == 401
    assert client.post("/admin/accounts", json=OMAR, headers=instructor).status_code == 403
    assert client.post("/admin/accounts", json=OMAR, headers=player).status_code == 403
    assert client.put("/admin/majors/se", json={"name": "New"}, headers=instructor).status_code == 403


def test_staff_list_and_switching_an_account_off(client, admin):
    user_id = client.post("/admin/accounts", json=OMAR, headers=admin).json()["user"]["userId"]
    assert [account["email"] for account in client.get("/admin/accounts", headers=admin).json()] == ["admin@uj.edu.sa", "omar@uj.edu.sa"]
    assert client.put(f"/admin/accounts/{user_id}/active", json={"active": False}, headers=admin).json()["user"]["active"] is False
    assert client.post("/accounts/login", json={"email": "omar@uj.edu.sa", "password": PASSWORD}).status_code == 403


def test_the_last_admin_cannot_be_switched_off(client, admin):
    me = client.get("/admin/accounts", headers=admin).json()[0]
    assert me["canBeDisabled"] is False
    answer = client.put(f"/admin/accounts/{me['userId']}/active", json={"active": False}, headers=admin)
    assert "account" in answer.json()["errors"]

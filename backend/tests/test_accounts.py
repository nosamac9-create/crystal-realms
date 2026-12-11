"""FR1.1 to FR1.5: register, log in, log out, reset the password, edit the profile."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update

from app.database import SessionLocal
from app.models import PasswordResetToken, PlayerLearner, User
from tests.conftest import PASSWORD, add_user, login

SAM = {"name": "Sam Alharbi", "email": "sam@uj.edu.sa", "password": PASSWORD, "consent": True}


def test_register_creates_a_player_and_logs_in(client):
    answer = client.post("/accounts/register", json=SAM)
    assert answer.status_code == 200
    assert answer.json()["user"]["role"] == "player"
    assert answer.json()["token"]
    with SessionLocal() as db:
        user = db.scalar(select(User))
        assert user.password_hash != PASSWORD and user.password_hash.startswith("$2")
        assert db.get(PlayerLearner, user.user_id).display_name == "Sam"


def test_register_refuses_a_used_email(client, player):
    answer = client.post("/accounts/register", json={**SAM, "email": "SAM@uj.edu.sa"})
    assert answer.status_code == 400
    assert "already registered" in answer.json()["errors"]["email"]


def test_register_checks_every_field(client):
    errors = client.post("/accounts/register", json={"name": " ", "email": "not-an-email", "password": "short"}).json()["errors"]
    assert set(errors) == {"name", "email", "password", "consent"}


def test_register_with_consent_ticked_is_accepted(client):
    assert client.post("/accounts/register", json=SAM).status_code == 200


def test_register_without_consent_is_refused(client):
    not_ticked = {**SAM, "consent": False}
    left_out = {"name": SAM["name"], "email": SAM["email"], "password": SAM["password"]}
    for body in (not_ticked, left_out):
        answer = client.post("/accounts/register", json=body)
        assert answer.status_code == 400
        assert answer.json()["errors"] == {"consent": "Tick the box to agree before you create an account."}
    with SessionLocal() as db:
        assert db.scalar(select(User)) is None


def test_login_gives_a_token(client, player):
    answer = client.post("/accounts/login", json={"email": "sam@uj.edu.sa", "password": PASSWORD})
    assert answer.status_code == 200
    assert client.get("/accounts/me", headers={"Authorization": f"Bearer {answer.json()['token']}"}).json()["user"]["email"] == "sam@uj.edu.sa"


def test_wrong_password_offers_a_reset(client, player):
    answer = client.post("/accounts/login", json={"email": "sam@uj.edu.sa", "password": "wrong-password"})
    assert answer.status_code == 401
    assert answer.json()["offerPasswordReset"] is True
    assert "password" in answer.json()["errors"]


def test_unknown_email_is_refused(client):
    answer = client.post("/accounts/login", json={"email": "nobody@uj.edu.sa", "password": PASSWORD})
    assert answer.status_code == 401
    assert "email" in answer.json()["errors"]


def test_requests_without_a_token_are_refused(client):
    assert client.get("/accounts/me").status_code == 401
    assert client.get("/accounts/me", headers={"Authorization": "Bearer made-up"}).status_code == 401


def test_logout_needs_a_login(client, player):
    assert client.post("/accounts/logout", headers=player).json() == {}
    assert client.post("/accounts/logout").status_code == 401


def test_disabled_account_cannot_log_in_or_use_its_token(client, player):
    with SessionLocal() as db:
        db.execute(update(User).values(is_active=False))
        db.commit()
    assert client.post("/accounts/login", json={"email": "sam@uj.edu.sa", "password": PASSWORD}).status_code == 403
    assert client.get("/accounts/me", headers=player).status_code == 401


def reset_token(link):
    return link.split("reset-token=")[1]


def test_password_reset_with_the_emailed_link(client, player, sent_links):
    assert client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"}).json() == {"sent": True}
    token = reset_token(sent_links[0])
    assert client.get(f"/accounts/reset-password/{token}").json() == {"email": "sam@uj.edu.sa"}
    answer = client.post("/accounts/reset-password", json={"token": token, "password": "new-password1", "repeat": "new-password1"})
    assert answer.status_code == 200
    assert client.post("/accounts/login", json={"email": "sam@uj.edu.sa", "password": PASSWORD}).status_code == 401
    assert client.post("/accounts/login", json={"email": "sam@uj.edu.sa", "password": "new-password1"}).status_code == 200


def test_reset_link_works_only_once(client, player, sent_links):
    client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    body = {"token": reset_token(sent_links[0]), "password": "new-password1", "repeat": "new-password1"}
    assert client.post("/accounts/reset-password", json=body).status_code == 200
    assert "link" in client.post("/accounts/reset-password", json=body).json()["errors"]


def test_expired_reset_link_is_refused(client, player, sent_links):
    client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    with SessionLocal() as db:
        db.execute(update(PasswordResetToken).values(expires_at=datetime.now(UTC) - timedelta(minutes=1)))
        db.commit()
    assert "link" in client.get(f"/accounts/reset-password/{reset_token(sent_links[0])}").json()["errors"]


def test_reset_for_unknown_email_sends_nothing_but_answers_the_same(client, sent_links):
    assert client.post("/accounts/forgot-password", json={"email": "nobody@uj.edu.sa"}).json() == {"sent": True}
    assert sent_links == []


def test_only_a_hash_of_the_reset_token_is_stored(client, player, sent_links):
    client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    with SessionLocal() as db:
        assert db.scalar(select(PasswordResetToken)).token_hash != reset_token(sent_links[0])


def test_reset_passwords_must_match(client, player, sent_links):
    client.post("/accounts/forgot-password", json={"email": "sam@uj.edu.sa"})
    body = {"token": reset_token(sent_links[0]), "password": "new-password1", "repeat": "new-password2"}
    assert "repeat" in client.post("/accounts/reset-password", json=body).json()["errors"]


def test_player_edits_their_profile(client, player):
    changes = {"displayName": "Sami", "characterType": "female", "look": {"skinTone": "tan", "hairStyle": "bob", "hairColour": "black"}}
    user = client.put("/accounts/profile", json=changes, headers=player).json()["user"]
    assert user["displayName"] == "Sami" and user["characterType"] == "female"
    assert user["look"] == {"skinTone": "tan", "hairStyle": "bob", "hairColour": "black"}
    assert client.get("/accounts/profile", headers=player).json()["user"]["displayName"] == "Sami"


def test_player_display_name_cannot_be_empty(client, player):
    assert "displayName" in client.put("/accounts/profile", json={"displayName": "  "}, headers=player).json()["errors"]


def test_staff_edit_their_name(client, admin):
    assert client.put("/accounts/profile", json={"name": "Dr. Hana Alzahrani"}, headers=admin).json()["user"]["name"] == "Dr. Hana Alzahrani"
    assert "name" in client.put("/accounts/profile", json={"name": ""}, headers=admin).json()["errors"]


def test_change_password_needs_the_current_one(client):
    add_user("instructor", "omar@uj.edu.sa")
    headers = login(client, "omar@uj.edu.sa")
    wrong = {"current": "not-my-password", "password": "new-password1", "repeat": "new-password1"}
    assert "current" in client.post("/accounts/change-password", json=wrong, headers=headers).json()["errors"]
    right = {**wrong, "current": PASSWORD}
    assert client.post("/accounts/change-password", json=right, headers=headers).json() == {"changed": True}
    assert client.post("/accounts/login", json={"email": "omar@uj.edu.sa", "password": "new-password1"}).status_code == 200

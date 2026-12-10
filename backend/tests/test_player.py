"""FR2.1 and FR2.2: the first-login setup and the language switch."""

SETUP = {"characterType": "female", "displayName": "Sami", "language": "ar", "majorId": "se"}


def test_new_player_has_not_done_the_setup(client, player):
    record = client.get("/player", headers=player).json()["player"]
    assert record["setupDone"] is False
    assert record["displayName"] == "Sam" and record["language"] == "en"
    assert record["level"] == 1 and record["xp"] == 0


def test_first_login_setup_saves_the_choices(client, player):
    record = client.post("/player/character", json=SETUP, headers=player).json()["player"]
    assert record["setupDone"] is True
    assert {key: record[key] for key in SETUP} == SETUP


def test_setup_checks_the_choices(client, player):
    errors = client.post("/player/character", json={"characterType": "robot", "displayName": "", "language": "fr", "majorId": "nope"}, headers=player).json()["errors"]
    assert set(errors) == {"characterType", "displayName", "language", "majorId"}


def test_switch_language_at_any_time(client, player):
    assert client.put("/player/language", json={"language": "ar"}, headers=player).json()["player"]["language"] == "ar"
    assert client.put("/player/language", json={"language": "en"}, headers=player).json()["player"]["language"] == "en"
    assert "language" in client.put("/player/language", json={"language": "fr"}, headers=player).json()["errors"]


def test_staff_have_no_player_profile(client, admin):
    assert client.get("/player", headers=admin).status_code == 403


def test_player_can_change_major(client, player):
    client.post("/player/character", json=SETUP, headers=player)
    assert client.put("/player/major", json={"majorId": "cne"}, headers=player).json()["player"]["majorId"] == "cne"
    assert client.get("/player", headers=player).json()["player"]["majorId"] == "cne"
    assert "majorId" in client.put("/player/major", json={"majorId": "nope"}, headers=player).json()["errors"]


def test_every_look_option_is_saved(client, player):
    look = {"skinTone": "deep", "hairStyle": "Hair_Long", "hairColour": "#4A2E1E"}
    client.put("/accounts/profile", json={"characterType": "female", "look": look}, headers=player)
    record = client.get("/player", headers=player).json()["player"]
    assert record["characterType"] == "female" and record["look"] == look

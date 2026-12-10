"""FR15.1: the Admin manages majors, courses, chapters and concepts."""

from tests.conftest import SIX_MAJORS, SMALL_PDF


def curriculum(client, headers):
    return client.get("/curriculum", headers=headers).json()


def test_add_course_chapter_and_concept(client, admin, course):
    everything = curriculum(client, admin)
    assert everything["courses"] == [{"courseId": "ccsw201", "majorId": "se", "code": "CCSW 201", "title": "Data Structures", "openToMajors": ["se"]}]
    assert everything["chapters"] == [{"courseId": "ccsw201", "chapterId": "c1", "title": "Stacks", "order": 1, "conceptMapConfirmed": False}]
    assert [concept["name"] for concept in everything["concepts"]] == ["Pop", "Push"]


def test_majors_can_be_renamed_but_not_added_or_deleted(client, admin):
    assert client.put("/admin/majors/se", json={"name": "Software Eng."}, headers=admin).json()["major"] == {"majorId": "se", "name": "Software Eng."}
    assert client.post("/admin/majors", json={"name": "Information Systems"}, headers=admin).status_code in (404, 405)
    assert client.delete("/admin/majors/cs", headers=admin).status_code in (404, 405)
    assert sorted(major["majorId"] for major in curriculum(client, admin)["majors"]) == sorted(SIX_MAJORS)


def test_a_course_belongs_to_the_major_it_was_added_to(client, admin):
    """Each major gets a course whose code looks like another major's code, as 'CNE' and 'SE' do."""
    codes = {major: f"{other.upper()} 101" for major, other in zip(SIX_MAJORS, list(SIX_MAJORS)[1:] + ["ai"])}
    for major, code in codes.items():
        added = client.post(f"/admin/majors/{major}/courses", json={"code": code, "title": f"Course of {major}"}, headers=admin).json()["course"]
        assert added["majorId"] == major and added["openToMajors"] == [major]
    for course in curriculum(client, admin)["courses"]:
        major = course["title"].removeprefix("Course of ")
        assert course["majorId"] == major and course["openToMajors"] == [major]


def test_players_can_read_the_curriculum_but_not_change_it(client, player, course):
    assert len(curriculum(client, player)["concepts"]) == 2
    assert client.post("/admin/courses/ccsw201/chapters", json={"title": "Queues"}, headers=player).status_code == 403
    assert client.get("/curriculum").status_code == 401


def test_names_must_be_given_and_different(client, admin, course):
    assert "name" in client.put("/admin/majors/cs", json={"name": "software engineering"}, headers=admin).json()["errors"]
    errors = client.post("/admin/majors/cs/courses", json={"code": "ccsw 201", "title": ""}, headers=admin).json()["errors"]
    assert set(errors) == {"code", "title"}
    assert "title" in client.post("/admin/courses/ccsw201/chapters", json={"title": "stacks"}, headers=admin).json()["errors"]
    assert "name" in client.post("/admin/courses/ccsw201/chapters/c1/concepts", json={"name": "PUSH"}, headers=admin).json()["errors"]


def test_edit_each_level(client, admin, course):
    assert client.put("/admin/majors/cs", json={"name": "Computing"}, headers=admin).json()["major"]["name"] == "Computing"
    edited = client.put("/admin/courses/ccsw201", json={"code": "CCSW 202", "title": "Data Structures 2"}, headers=admin).json()["course"]
    assert (edited["courseId"], edited["code"], edited["title"]) == ("ccsw201", "CCSW 202", "Data Structures 2")
    assert client.put("/admin/courses/ccsw201/chapters/c1", json={"title": "Stacks & Queues"}, headers=admin).json()["chapter"]["title"] == "Stacks & Queues"
    assert client.put(f"/admin/concepts/{course['push']}", json={"name": "Push item"}, headers=admin).json()["concept"]["name"] == "Push item"
    assert "name" in client.put(f"/admin/concepts/{course['push']}", json={"name": "Pop"}, headers=admin).json()["errors"]


def test_new_chapters_go_last(client, admin, course):
    second = client.post("/admin/courses/ccsw201/chapters", json={"title": "Queues"}, headers=admin).json()["chapter"]
    assert (second["chapterId"], second["order"]) == ("c2", 2)


def test_prerequisites_and_no_loops(client, admin, course):
    link = f"/admin/concepts/{course['pop']}/prerequisites"
    assert client.post(link, json={"prerequisiteId": course["push"]}, headers=admin).json()["concept"]["prerequisites"] == [course["push"]]
    assert "already linked" in client.post(link, json={"prerequisiteId": course["push"]}, headers=admin).json()["errors"]["conceptId"]
    back = client.post(f"/admin/concepts/{course['push']}/prerequisites", json={"prerequisiteId": course["pop"]}, headers=admin)
    assert "loop" in back.json()["errors"]["conceptId"]
    assert "different" in client.post(link, json={"prerequisiteId": course["pop"]}, headers=admin).json()["errors"]["conceptId"]
    # prerequisites come first in the curriculum
    assert [concept["name"] for concept in curriculum(client, admin)["concepts"]] == ["Push", "Pop"]


def test_confirm_concept_map(client, admin, course):
    assert client.post("/admin/courses/ccsw201/chapters/c1/confirm-concept-map", headers=admin).json()["chapter"]["conceptMapConfirmed"] is True


def test_delete_concept_chapter_and_course(client, admin, course, stored_files):
    client.post("/admin/materials", data={"courseId": "ccsw201"}, files={"file": ("notes.pdf", SMALL_PDF)}, headers=admin)
    assert len(stored_files) == 1
    assert client.delete(f"/admin/concepts/{course['push']}", headers=admin).json() == {"deleted": True}
    assert len(curriculum(client, admin)["concepts"]) == 1
    client.delete("/admin/courses/ccsw201/chapters/c1", headers=admin)
    assert curriculum(client, admin)["concepts"] == []
    client.delete("/admin/courses/ccsw201", headers=admin)
    assert curriculum(client, admin)["courses"] == [] and stored_files == {}


def test_missing_rows_answer_not_found(client, admin):
    assert client.put("/admin/courses/nope", json={"code": "X 1", "title": "X"}, headers=admin).status_code == 404
    assert client.delete("/admin/concepts/nope", headers=admin).status_code == 404

"""FR15.2 and FR15.4 to FR15.7: upload, review, approve, reject and add course material."""

from app.materials import storage_name
from tests.conftest import SMALL_PDF


def upload(client, headers, area="admin", name="Stacks.pdf", content=SMALL_PDF, **place):
    data = {"courseId": "ccsw201", "chapterId": "c1", "use": "course", **place}
    return client.post(f"/{area}/materials", data=data, files={"file": (name, content)}, headers=headers)


def test_admin_upload_waits_for_review(client, admin, course, stored_files):
    material = upload(client, admin).json()["material"]
    assert material["status"] == "pending" and material["fileName"] == "Stacks.pdf"
    assert (material["courseId"], material["chapterId"], material["use"]) == ("ccsw201", "c1", "course")
    assert material["uploadedBy"]["name"] == "Dr. Hana" and material["reviewedBy"] is None
    assert list(stored_files.values()) == [SMALL_PDF]
    assert list(stored_files) == [f"ccsw201/{material['materialId']}/Stacks.pdf"]


def test_storage_name_is_plain_ascii():
    assert storage_name("Week 1 (slides).pdf") == "Week_1_slides.pdf"
    assert storage_name("محاضرة الأسبوع 1.pdf") == "material.pdf"


def test_upload_must_be_a_real_pdf(client, admin, course, stored_files):
    assert "not a PDF" in upload(client, admin, name="notes.docx").json()["errors"]["file"]
    assert "cannot be read" in upload(client, admin, content=b"just some text").json()["errors"]["file"]
    assert "Choose" in client.post("/admin/materials", data={"courseId": "ccsw201"}, headers=admin).json()["errors"]["file"]
    assert stored_files == {}


def test_upload_needs_an_existing_course(client, admin, course):
    assert upload(client, admin, courseId="nope", chapterId="").status_code == 404


def test_instructor_sees_pending_files_and_opens_one(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    assert [material["materialId"] for material in client.get("/instructor/materials/pending", headers=instructor).json()] == [material_id]
    links = client.get(f"/materials/{material_id}/link", headers=instructor).json()
    assert links["fileUrl"].startswith("https://storage.test/ccsw201/") and "name=Stacks.pdf&download=False" in links["fileUrl"]
    assert "name=Stacks.pdf&download=True" in links["downloadUrl"]


def test_admin_can_open_a_file_but_a_player_cannot(client, admin, player, course):
    material = upload(client, admin).json()["material"]
    assert material["uploadedAt"]
    assert client.get(f"/materials/{material['materialId']}/link", headers=admin).status_code == 200
    assert client.get(f"/materials/{material['materialId']}/link", headers=player).status_code == 403


def test_approve_notifies_the_admin(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    material = client.post(f"/instructor/materials/{material_id}/approve", headers=instructor).json()["material"]
    assert material["status"] == "approved" and material["reviewedBy"]["name"] == "Dr. Omar"
    assert client.get("/instructor/materials/pending", headers=instructor).json() == []
    assert [notice["text"] for notice in client.get("/admin/notifications", headers=admin).json()] == ["Dr. Omar approved Stacks.pdf."]


def test_reject_needs_a_comment_and_notifies_the_admin(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    reject = f"/instructor/materials/{material_id}/reject"
    assert "comment" in client.post(reject, json={"comment": "  "}, headers=instructor).json()["errors"]
    material = client.post(reject, json={"comment": "Page 4 is out of date."}, headers=instructor).json()["material"]
    assert material["status"] == "rejected" and material["comment"] == "Page 4 is out of date."
    assert client.get("/admin/notifications", headers=admin).json()[0]["text"] == "Dr. Omar rejected Stacks.pdf."
    client.post("/admin/notifications/read", headers=admin)
    assert client.get("/admin/notifications", headers=admin).json() == []


def test_a_file_is_reviewed_only_once(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    client.post(f"/instructor/materials/{material_id}/approve", headers=instructor)
    again = client.post(f"/instructor/materials/{material_id}/reject", json={"comment": "No."}, headers=instructor)
    assert "already reviewed" in again.json()["errors"]["materialId"]


def test_corrected_file_goes_back_to_review_with_the_old_comment(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    client.post(f"/instructor/materials/{material_id}/reject", json={"comment": "Page 4 is out of date."}, headers=instructor)
    corrected = client.post(f"/admin/materials/{material_id}/corrected", files={"file": ("Stacks_v2.pdf", SMALL_PDF)}, headers=admin).json()["material"]
    assert corrected["status"] == "pending" and corrected["previousComment"] == "Page 4 is out of date."
    assert (corrected["courseId"], corrected["chapterId"]) == ("ccsw201", "c1")
    # the rejected file is replaced in the list by its corrected one
    assert [material["fileName"] for material in client.get("/materials", headers=admin).json()] == ["Stacks_v2.pdf"]
    twice = client.post(f"/admin/materials/{material_id}/corrected", files={"file": ("Stacks_v3.pdf", SMALL_PDF)}, headers=admin)
    assert "file" in twice.json()["errors"]


def test_instructor_adds_own_material_as_approved(client, admin, instructor, course):
    material = upload(client, instructor, area="instructor", name="Extra.pdf", chapterId="", use="shelf").json()["material"]
    assert material["status"] == "approved" and material["use"] == "shelf" and material["chapterId"] is None
    assert material["reviewedBy"]["name"] == "Dr. Omar"
    assert client.get("/admin/notifications", headers=admin).json() == []


def test_role_checks_on_material_routes(client, admin, instructor, player, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    assert client.post(f"/instructor/materials/{material_id}/approve", headers=admin).status_code == 403
    assert upload(client, instructor).status_code == 403
    assert client.get("/materials", headers=player).status_code == 403
    assert client.get("/instructor/materials/pending", headers=player).status_code == 403
    assert client.get("/materials").status_code == 401

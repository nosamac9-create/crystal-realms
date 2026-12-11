"""FR15.2 and FR15.4 to FR15.7: upload, review, approve, reject, add and delete course material."""

from app.materials import storage_name
from tests.conftest import SMALL_PDF, add_user, login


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
    assert [notice["text"] for notice in client.get("/admin/notifications", headers=admin).json()] == ["\u2068Dr. Omar\u2069 approved \u2068Stacks.pdf\u2069."]


def test_reject_needs_a_comment_and_notifies_the_admin(client, admin, instructor, course):
    material_id = upload(client, admin).json()["material"]["materialId"]
    reject = f"/instructor/materials/{material_id}/reject"
    assert "comment" in client.post(reject, json={"comment": "  "}, headers=instructor).json()["errors"]
    material = client.post(reject, json={"comment": "Page 4 is out of date."}, headers=instructor).json()["material"]
    assert material["status"] == "rejected" and material["comment"] == "Page 4 is out of date."
    assert client.get("/admin/notifications", headers=admin).json()[0]["text"] == "\u2068Dr. Omar\u2069 rejected \u2068Stacks.pdf\u2069."
    client.post("/admin/notifications/read", headers=admin)
    assert client.get("/admin/notifications", headers=admin).json() == []


def test_notice_keeps_an_arabic_file_name_in_order(client, admin, instructor, course):
    material_id = upload(client, admin, name="محاضرة 3.pdf").json()["material"]["materialId"]
    client.post(f"/instructor/materials/{material_id}/approve", headers=instructor)
    text = client.get("/admin/notifications", headers=admin).json()[0]["text"]
    assert text == "\u2068Dr. Omar\u2069 approved \u2068محاضرة 3.pdf\u2069."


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


def file_names(client, headers):
    return [material["fileName"] for material in client.get("/materials", headers=headers).json()]


def test_admin_deletes_any_file_and_it_leaves_storage(client, admin, instructor, course, stored_files):
    own = upload(client, admin).json()["material"]["materialId"]
    theirs = upload(client, instructor, area="instructor", name="Extra.pdf").json()["material"]["materialId"]
    client.post(f"/instructor/materials/{own}/reject", json={"comment": "Old slides."}, headers=instructor)
    assert client.delete(f"/materials/{own}", headers=admin).json() == {"deleted": True}
    assert client.delete(f"/materials/{theirs}", headers=admin).json() == {"deleted": True}
    assert file_names(client, admin) == [] and stored_files == {}
    assert client.get("/admin/notifications", headers=admin).json() == []
    assert client.delete(f"/materials/{own}", headers=admin).status_code == 404


def test_instructor_deletes_only_own_files(client, admin, instructor, course, stored_files):
    admins_file = upload(client, admin).json()["material"]["materialId"]
    own = upload(client, instructor, area="instructor", name="Extra.pdf").json()["material"]["materialId"]
    assert client.delete(f"/materials/{admins_file}", headers=instructor).status_code == 403
    add_user("instructor", "second@uj.edu.sa", "Dr. Sara")
    assert client.delete(f"/materials/{own}", headers=login(client, "second@uj.edu.sa")).status_code == 403
    assert client.delete(f"/materials/{own}", headers=instructor).json() == {"deleted": True}
    assert file_names(client, admin) == ["Stacks.pdf"] and len(stored_files) == 1


def test_player_cannot_delete_material(client, admin, player, course, stored_files):
    material_id = upload(client, admin).json()["material"]["materialId"]
    assert client.delete(f"/materials/{material_id}", headers=player).status_code == 403
    assert client.delete(f"/materials/{material_id}").status_code == 401
    assert len(stored_files) == 1


def test_deleting_a_corrected_file_also_removes_the_rejected_one(client, admin, instructor, course, stored_files):
    rejected = upload(client, admin).json()["material"]["materialId"]
    client.post(f"/instructor/materials/{rejected}/reject", json={"comment": "Page 4 is out of date."}, headers=instructor)
    corrected = client.post(f"/admin/materials/{rejected}/corrected", files={"file": ("Stacks_v2.pdf", SMALL_PDF)}, headers=admin).json()["material"]
    assert len(stored_files) == 2
    assert client.delete(f"/materials/{corrected['materialId']}", headers=admin).json() == {"deleted": True}
    # the old rejected file does not come back in the list, and both PDFs are gone
    assert file_names(client, admin) == [] and stored_files == {}
    assert client.delete(f"/materials/{rejected}", headers=admin).status_code == 404

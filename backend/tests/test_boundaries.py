"""Boundary values: the shortest and longest password, and the largest PDF."""

import pytest

from app.pdf_check import MAX_BYTES, pdf_problem


def register_with_password(client, password):
    body = {"name": "Boundary Test", "email": "boundary@uj.edu.sa", "password": password, "consent": True}
    return client.post("/accounts/register", json=body)


@pytest.mark.parametrize("length", [8, 72])
def test_register_accepts_password_at_the_limits(client, length):
    answer = register_with_password(client, "p" * length)
    assert answer.status_code == 200


@pytest.mark.parametrize("length, message", [(7, "at least 8"), (73, "72 characters at most")])
def test_register_refuses_password_past_the_limits(client, length, message):
    answer = register_with_password(client, "p" * length)
    assert answer.status_code == 400
    assert message in answer.json()["errors"]["password"]


def pdf_of_size(size):
    """A file that starts and ends like a PDF and is exactly size bytes long."""
    start, end = b"%PDF-1.4\n", b"\n%%EOF\n"
    return start + b"0" * (size - len(start) - len(end)) + end


def test_pdf_of_exactly_50_mb_is_accepted():
    content = pdf_of_size(MAX_BYTES)
    assert len(content) == 50 * 1024 * 1024
    assert pdf_problem("Lecture.pdf", content) == ""


def test_pdf_one_byte_over_50_mb_is_refused():
    content = pdf_of_size(MAX_BYTES + 1)
    assert pdf_problem("Lecture.pdf", content) == "This file is larger than 50 MB. Upload a smaller PDF."

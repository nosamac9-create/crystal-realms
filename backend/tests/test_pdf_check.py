from app.pdf_check import MAX_BYTES, pdf_problem

SMALL_PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def test_real_pdf_is_accepted():
    assert pdf_problem("notes.pdf", SMALL_PDF) == ""


def test_other_file_type_is_refused():
    assert "not a PDF" in pdf_problem("notes.docx", SMALL_PDF)


def test_renamed_file_is_refused():
    assert "cannot be read" in pdf_problem("photo.pdf", b"\x89PNG not really a pdf")


def test_cut_off_pdf_is_refused():
    assert "cannot be read" in pdf_problem("notes.pdf", b"%PDF-1.4\n1 0 obj")


def test_empty_file_is_refused():
    assert "empty" in pdf_problem("notes.pdf", b"")


def test_too_large_file_is_refused():
    too_large = b"%PDF-" + b"0" * MAX_BYTES + b"%%EOF"
    assert "50 MB" in pdf_problem("notes.pdf", too_large)

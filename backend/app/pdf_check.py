"""Checks that an uploaded file is a real PDF and not too large."""

MAX_BYTES = 50 * 1024 * 1024


def pdf_problem(file_name, content):
    """What is wrong with the file, or '' when it can be saved."""
    if not file_name:
        return "Choose a PDF file."
    if not file_name.lower().endswith(".pdf"):
        return "This is not a PDF. Save the material as a PDF and upload it again."
    if len(content) == 0:
        return "This file is empty, so it cannot be read."
    if len(content) > MAX_BYTES:
        return "This file is larger than 50 MB. Upload a smaller PDF."
    # a real PDF starts with %PDF- and has %%EOF near its end
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-1024:]:
        return "This file cannot be read as a PDF. It may be damaged. Export it again and upload the new copy."
    return ""

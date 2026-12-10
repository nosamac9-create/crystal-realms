"""How the API says no: a JSON answer { "errors": { field: message } }."""

from fastapi.responses import JSONResponse


class Refused(Exception):
    """A request the server refuses. The screen shows each message under its field."""

    def __init__(self, errors, status=400, **extra):
        self.errors = errors
        self.status = status
        self.extra = extra


def refused_answer(request, error):
    return JSONResponse({"errors": error.errors, **error.extra}, status_code=error.status)


def wrong_shape_answer(request, error):
    return JSONResponse({"errors": {"request": "The request is not in the expected format."}}, status_code=422)

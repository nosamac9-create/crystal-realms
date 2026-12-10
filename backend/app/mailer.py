"""Sends the password reset email by SMTP (Gmail: port 587 with STARTTLS).
Without SMTP settings the link is printed in the server log instead."""

import logging
import smtplib

from app import config
from app.reset_email import reset_email

log = logging.getLogger("uvicorn.error")

SMTP_TIMEOUT_SECONDS = 20


def send_reset_link(email, link, name="", language="en"):
    """Returns True when the email was handed to the mail server. A failure is logged, never raised."""
    if not config.SMTP_HOST:
        log.info("Password reset link for %s: %s", email, link)
        return True
    message = reset_email(name or email, link, language)
    message["From"] = f"Crystal Realms <{config.SMTP_FROM or config.SMTP_USER}>"
    message["To"] = email
    step = "connecting to the mail server"
    try:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=SMTP_TIMEOUT_SECONDS) as server:
            server.starttls()
            if config.SMTP_USER:
                # a refused login often shows up only as a closed connection
                step = "logging in (check SMTP_USER and SMTP_PASSWORD; Gmail needs an app password)"
                server.login(config.SMTP_USER, config.SMTP_PASSWORD)
            step = "sending"
            server.send_message(message)
        return True
    except Exception as problem:
        # the step and the mail server's answer, never the settings themselves
        log.error("Could not send the password reset email to %s while %s: %s %s", email, step, type(problem).__name__, problem)
        return False

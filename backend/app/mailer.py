"""Sends the password reset email. Without SMTP settings the link is printed in the server log."""

import logging
import smtplib
from email.message import EmailMessage

from app import config

log = logging.getLogger("uvicorn.error")


def send_reset_link(email, link):
    if not config.SMTP_HOST:
        log.info("Password reset link for %s: %s", email, link)
        return
    message = EmailMessage()
    message["Subject"] = "Reset your Crystal Realms password"
    message["From"] = config.SMTP_FROM or config.SMTP_USER
    message["To"] = email
    message.set_content(f"Open this link to choose a new password:\n\n{link}\n\nIf you did not ask for it, ignore this email.")
    with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT) as server:
        server.starttls()
        if config.SMTP_USER:
            server.login(config.SMTP_USER, config.SMTP_PASSWORD)
        server.send_message(message)

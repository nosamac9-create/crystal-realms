"""The password reset email (FR1.4): a plain-text version and a simple HTML one.
English always, and Arabic under it when the player plays in Arabic."""

from email.message import EmailMessage
from html import escape

from app.password_reset import LINK_MINUTES

# the game's own colours (src/ui/ui-real.css): dark wood, gold and crystal teal
DARK, GOLD, TEAL, CREAM, INK, MUTED = "#1c1814", "#d6b26e", "#3f8f86", "#fbf6ec", "#2a2016", "#6b5a44"

ENGLISH = {
    "greeting": "Hello {name},",
    "message": "We received a request to reset the password for your Crystal Realms account. Press the button to choose a new one.",
    "button": "Reset password",
    "expires": f"The link works once and stops working after {LINK_MINUTES} minutes.",
    "ignore": "If you didn't ask for this, you can ignore this email. Your password will not change.",
    "fallback": "If the button does not work, copy this link into your browser:",
}
ARABIC = {
    "greeting": "مرحبًا {name}،",
    "message": "وصلنا طلب لإعادة تعيين كلمة المرور لحسابك في Crystal Realms. اضغط الزر لاختيار كلمة مرور جديدة.",
    "button": "إعادة تعيين كلمة المرور",
    "expires": f"يعمل الرابط مرة واحدة فقط وتنتهي صلاحيته بعد {LINK_MINUTES} دقيقة.",
    "ignore": "إذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة ولن تتغير كلمة المرور.",
    "fallback": "إذا لم يعمل الزر، انسخ هذا الرابط في المتصفح:",
}


def plain_part(words, name, link):
    return "\n\n".join([words["greeting"].format(name=name), words["message"], link, words["expires"], words["ignore"]])


def html_part(words, name, link, direction):
    align = "right" if direction == "rtl" else "left"
    paragraph = f'style="margin:0 0 16px;font-size:16px;line-height:1.55;color:{INK};text-align:{align}"'
    small = f'style="margin:0 0 12px;font-size:14px;line-height:1.5;color:{MUTED};text-align:{align}"'
    safe_link = escape(link)
    return f"""<div dir="{direction}" style="padding:28px 32px">
  <p {paragraph}>{escape(words["greeting"].format(name=name))}</p>
  <p {paragraph}>{escape(words["message"])}</p>
  <p style="margin:24px 0;text-align:center"><a href="{safe_link}" style="display:inline-block;padding:14px 32px;border-radius:999px;background:{TEAL};color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">{escape(words["button"])}</a></p>
  <p {small}>{escape(words["expires"])}</p>
  <p {small}>{escape(words["ignore"])}</p>
  <p {small}>{escape(words["fallback"])}<br><a href="{safe_link}" style="color:{TEAL};word-break:break-all">{safe_link}</a></p>
</div>"""


def page(sections):
    divider = '<hr style="margin:0 32px;border:0;border-top:1px solid #e6d9bf">'
    return f"""<!DOCTYPE html>
<html><body style="margin:0;padding:24px 12px;background:#efe6d6;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-radius:18px;overflow:hidden;background:{CREAM};border:1px solid #e6d9bf">
<tr><td style="padding:22px 32px;background:{DARK};text-align:center">
  <span style="font-family:Georgia,serif;font-size:26px;color:{GOLD}"><span style="color:#7fd8cf">&#9670;</span> Crystal Realms</span>
</td></tr>
<tr><td>{divider.join(sections)}</td></tr>
</table></td></tr></table>
</body></html>"""


def reset_email(name, link, language):
    """The finished email, without the From and To lines."""
    languages = [(ENGLISH, "ltr")] + ([(ARABIC, "rtl")] if language == "ar" else [])
    message = EmailMessage()
    message["Subject"] = "Reset your Crystal Realms password" + (" | إعادة تعيين كلمة المرور" if language == "ar" else "")
    message.set_content("\n\n----------\n\n".join(plain_part(words, name, link) for words, _ in languages))
    message.add_alternative(page([html_part(words, name, link, direction) for words, direction in languages]), subtype="html")
    return message

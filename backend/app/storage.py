"""File storage through the S3 API. Works with Supabase Storage now and any S3 service later."""

from urllib.parse import quote

import boto3
from botocore.config import Config

from app import config

LINK_SECONDS = 300


def s3_client():
    return boto3.client(
        "s3",
        endpoint_url=config.S3_ENDPOINT,
        region_name=config.S3_REGION,
        aws_access_key_id=config.S3_ACCESS_KEY_ID,
        aws_secret_access_key=config.S3_SECRET_ACCESS_KEY,
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


def save_pdf(key, content):
    s3_client().put_object(Bucket=config.S3_BUCKET, Key=key, Body=content, ContentType="application/pdf")


def disposition(kind, file_name):
    """Tells the browser the file's own name. kind is 'inline' (show it) or 'attachment' (save it)."""
    plain_name = file_name.encode("ascii", "replace").decode().replace('"', "'")
    return f"{kind}; filename=\"{plain_name}\"; filename*=UTF-8''{quote(file_name)}"


def file_link(key, file_name, download=False):
    """A link that shows (or saves) the file under its original name and stops working after a few minutes."""
    kind = "attachment" if download else "inline"
    params = {"Bucket": config.S3_BUCKET, "Key": key, "ResponseContentDisposition": disposition(kind, file_name)}
    return s3_client().generate_presigned_url("get_object", Params=params, ExpiresIn=LINK_SECONDS)


def delete_file(key):
    s3_client().delete_object(Bucket=config.S3_BUCKET, Key=key)

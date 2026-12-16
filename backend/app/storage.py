"""Private files: answer-sheet photos and consent forms. Cloudflare R2 when deployed, a folder on
disk otherwise. Browsers upload straight to a short-lived signed address, not through the API."""

import asyncio
import time
from pathlib import Path
from typing import Protocol
from urllib.parse import urlencode

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from app import security
from app.config import Settings

UPLOAD_URL_SECONDS = 900
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
LOCAL_FILES_PATH = "/api/v1/local-files"


# Answer-sheet pictures only. The bucket deletes anything here after 37 days (docs/RUNBOOK.md), in
# case our own nightly job does not run. Consent forms and voices are kept elsewhere.
def photo_folder(school_id: str) -> str:
    return f"photos/{school_id}/"


def crop_key(school_id: str, test_id: str, student_id: str, number: int) -> str:
    """Where the picture of one answer box is kept."""
    return f"{photo_folder(school_id)}{test_id}/crops/{student_id}-{number}.png"


def feedback_folder(school_id: str) -> str:
    return f"feedback/{school_id}/"


# Not under photos/: these are kept for a year, with the school's separate consent.
def quality_folder(school_id: str) -> str:
    return f"quality/{school_id}/"


class MissingFile(Exception):
    pass


class Storage(Protocol):
    def upload_url(self, key: str, content_type: str, size: int) -> str:
        """A PUT address that accepts exactly this type and size, for 15 minutes."""
        ...

    async def get(self, key: str) -> bytes: ...
    async def put(self, key: str, data: bytes, content_type: str) -> None: ...
    async def delete(self, key: str) -> None: ...
    async def delete_folder(self, prefix: str) -> None: ...


class R2Storage:
    def __init__(self, account_id: str, key_id: str, secret: str, bucket: str) -> None:
        self._bucket = bucket
        self._s3 = boto3.client(
            "s3",
            endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
            aws_access_key_id=key_id,
            aws_secret_access_key=secret,
            region_name="auto",
            config=Config(signature_version="s3v4"),
        )

    def upload_url(self, key: str, content_type: str, size: int) -> str:
        # Type and length are signed headers: R2 refuses anything else.
        url: str = self._s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self._bucket,
                "Key": key,
                "ContentType": content_type,
                "ContentLength": size,
            },
            ExpiresIn=UPLOAD_URL_SECONDS,
        )
        return url

    async def get(self, key: str) -> bytes:
        def read() -> bytes:
            data: bytes = self._s3.get_object(Bucket=self._bucket, Key=key)["Body"].read()
            return data

        try:
            return await asyncio.to_thread(read)
        except ClientError as exc:
            if exc.response["Error"]["Code"] in ("NoSuchKey", "404"):
                raise MissingFile(key) from exc
            raise

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        await asyncio.to_thread(
            self._s3.put_object,
            Bucket=self._bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
        )

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self._s3.delete_object, Bucket=self._bucket, Key=key)

    async def delete_folder(self, prefix: str) -> None:
        def run() -> None:
            pages = self._s3.get_paginator("list_objects_v2").paginate(
                Bucket=self._bucket, Prefix=prefix
            )
            for page in pages:
                for item in page.get("Contents", []):
                    self._s3.delete_object(Bucket=self._bucket, Key=item["Key"])

        await asyncio.to_thread(run)


class LocalStorage:
    """Development and CI. api/local_files.py accepts the signed uploads."""

    def __init__(self, folder: str, secret: str) -> None:
        self._root = Path(folder).resolve()
        self._secret = secret

    def _signature(self, key: str, content_type: str, size: int, expires: int) -> str:
        return security.sign(self._secret, "upload", f"{key}|{content_type}|{size}|{expires}")

    def upload_url(self, key: str, content_type: str, size: int) -> str:
        expires = int(time.time()) + UPLOAD_URL_SECONDS
        query = {
            "type": content_type,
            "size": size,
            "expires": expires,
            "signature": self._signature(key, content_type, size, expires),
        }
        return f"{LOCAL_FILES_PATH}/{key}?{urlencode(query)}"

    def allows(self, key: str, content_type: str, size: int, expires: int, signature: str) -> bool:
        return expires > time.time() and security.same(
            signature, self._signature(key, content_type, size, expires)
        )

    def _path(self, key: str) -> Path:
        path = (self._root / key).resolve()
        if not path.is_relative_to(self._root):
            raise MissingFile(key)
        return path

    async def get(self, key: str) -> bytes:
        try:
            return await asyncio.to_thread(self._path(key).read_bytes)
        except FileNotFoundError as exc:
            raise MissingFile(key) from exc

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        path = self._path(key)

        def write() -> None:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)

        await asyncio.to_thread(write)

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self._path(key).unlink, missing_ok=True)

    async def delete_folder(self, prefix: str) -> None:
        def run() -> None:
            for path in self._path(prefix).rglob("*"):
                if path.is_file():
                    path.unlink()

        await asyncio.to_thread(run)


def storage_for(settings: Settings) -> Storage:
    if not settings.is_deployed:
        return LocalStorage(settings.local_files_dir, settings.session_secret.get_secret_value())
    return r2_storage(settings)


def r2_storage(settings: Settings) -> R2Storage:
    # config.py refuses to start a deployed app without these.
    assert settings.r2_account_id and settings.r2_access_key_id
    assert settings.r2_secret_access_key and settings.r2_bucket
    return R2Storage(
        settings.r2_account_id,
        settings.r2_access_key_id,
        settings.r2_secret_access_key.get_secret_value(),
        settings.r2_bucket,
    )

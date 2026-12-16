from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest

from app.storage import LocalStorage, MissingFile, R2Storage


def test_r2_address_signs_the_type_and_size() -> None:
    url = R2Storage("acc", "key", "secret", "photos").upload_url("s/t/a.jpg", "image/jpeg", 1234)

    parts, query = urlparse(url), parse_qs(urlparse(url).query)
    assert parts.scheme == "https" and parts.netloc.endswith("acc.r2.cloudflarestorage.com")
    assert parts.path.endswith("/s/t/a.jpg")
    assert query["X-Amz-Expires"] == ["900"]
    assert {"content-length", "content-type"} <= set(query["X-Amz-SignedHeaders"][0].split(";"))
    assert "secret" not in url


async def test_local_files_cannot_leave_their_folder(tmp_path: Path) -> None:
    storage = LocalStorage(str(tmp_path / "files"), "secret")

    with pytest.raises(MissingFile):
        await storage.put("../outside.txt", b"x", "text/plain")
    with pytest.raises(MissingFile):
        await storage.get("missing.jpg")


async def test_deleting_a_folder_leaves_its_neighbours(tmp_path: Path) -> None:
    storage = LocalStorage(str(tmp_path), "secret")
    for key in ("sch-1/t/a.jpg", "sch-1/b.pdf", "sch-10/c.jpg"):
        await storage.put(key, b"x", "image/jpeg")

    await storage.delete_folder("sch-1/")

    assert await storage.get("sch-10/c.jpg") == b"x"
    for gone in ("sch-1/t/a.jpg", "sch-1/b.pdf"):
        with pytest.raises(MissingFile):
            await storage.get(gone)

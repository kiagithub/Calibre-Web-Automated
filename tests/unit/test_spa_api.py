# Calibre-Web Automated – fork of Calibre-Web
# SPDX-License-Identifier: GPL-3.0-or-later

import time

import pytest
from PIL import Image

from cps.spa.jobs import AsyncJobQueue
from cps.spa.thumbnails import get_or_build_webp_thumbnail


@pytest.mark.unit
def test_async_job_queue_runs_and_records_completion():
    queue = AsyncJobQueue(max_workers=1)
    job = queue.submit(
        kind="import",
        title="Dune",
        fn=lambda: {"book_id": 42, "message": "Imported Dune"},
    )
    assert job["kind"] == "import"
    assert job["title"] == "Dune"

    deadline = time.monotonic() + 3.0
    final = None
    while time.monotonic() < deadline:
        final = queue.get_job(job["id"])
        if final and final["status"] in ("done", "error"):
            break
        time.sleep(0.02)

    assert final is not None
    assert final["status"] == "done"
    assert final["result"]["book_id"] == 42
    assert final["message"] == "Imported Dune"


@pytest.mark.unit
def test_webp_thumbnail_cache_creates_and_reuses_webp(tmp_path, monkeypatch):
    from cps import ub

    monkeypatch.setattr(ub, "app_DB_path", str(tmp_path / "app.db"))
    src = tmp_path / "cover.jpg"
    img = Image.new("RGB", (600, 900), color=(30, 80, 140))
    img.save(src, format="JPEG")

    first = get_or_build_webp_thumbnail(src)
    assert first is not None
    data1, mime1 = first
    assert mime1 == "image/webp"
    assert data1[:4] == b"RIFF" and data1[8:12] == b"WEBP"

    # Second call hits cached file
    second = get_or_build_webp_thumbnail(src)
    assert second == first


@pytest.mark.unit
def test_sanitize_description_html_strips_xss():
    from cps.spa.routes import sanitize_description_html

    dirty = '<p>Great book!</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:evil()">click</a><a href="https://example.com">safe</a>'
    cleaned = sanitize_description_html(dirty)
    assert "<script>" not in cleaned
    assert "onerror" not in cleaned
    assert "javascript:" not in cleaned
    assert "<p>Great book!</p>" in cleaned
    assert 'href="https://example.com"' in cleaned

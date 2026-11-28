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


@pytest.mark.unit
def test_edition_grouping_books_and_movies():
    from cps.spa.service import group_book_editions, group_movie_editions

    books = [
        {"id": 1, "source": "calibre", "media_type": "ebook", "title": "Dune", "authors": ["Frank Herbert"], "formats": ["EPUB"], "has_cover": True, "on_kindle": False, "rating": 4.5, "location": ""},
        {"id": 2, "source": "personal", "media_type": "physical", "title": "Dune: Deluxe Edition", "authors": ["Frank Herbert"], "formats": ["Physical"], "has_cover": False, "on_kindle": False, "rating": None, "location": "Shelf A"},
        {"id": 3, "source": "personal", "media_type": "kindle", "title": "Dune", "authors": ["Frank Herbert"], "formats": ["Kindle"], "has_cover": False, "on_kindle": True, "rating": None, "location": ""},
    ]
    grouped = group_book_editions(books)
    assert len(grouped) == 1
    assert grouped[0]["edition_count"] == 3
    assert grouped[0]["formats"] == ["EPUB", "Physical", "Kindle"]
    assert grouped[0]["on_kindle"] is True

    movies = [
        {"id": 1, "title": "Arrival", "release_year": "2016", "media_format": "Blu-ray", "has_poster": True, "location": "Rack 1"},
        {"id": 2, "title": "Arrival", "release_year": "2016", "media_format": "4K UHD", "has_poster": True, "location": "Rack 2"},
    ]
    m_grouped = group_movie_editions(movies)
    assert len(m_grouped) == 1
    assert m_grouped[0]["edition_count"] == 2
    assert set(m_grouped[0]["all_formats"]) == {"Blu-ray", "4K UHD"}


@pytest.mark.unit
def test_companion_deep_links_for_movies_and_books(monkeypatch):
    from cps.spa.service import companion_deep_links

    monkeypatch.setenv("PLEX_URL", "http://plex.local:32400")
    monkeypatch.setenv("JELLYFIN_URL", "https://jelly.example.com")
    monkeypatch.setenv("AUDIOBOOKSHELF_URL", "http://abs.local:13378")

    movie_links = companion_deep_links(title="Dune Part Two", kind="movie")
    assert [l["name"] for l in movie_links] == ["Plex", "Jellyfin"]
    assert "Dune%20Part%20Two" in movie_links[0]["url"]

    book_links = companion_deep_links(title="Project Hail Mary", kind="book")
    assert [l["name"] for l in book_links] == ["Audiobookshelf"]
    assert "Project%20Hail%20Mary" in book_links[0]["url"]


@pytest.mark.unit
def test_media_status_model_roundtrip():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from cps import ub
    from cps.spa.models import MediaStatus

    engine = create_engine(
        "sqlite+pysqlite:///:memory:", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    ub.Base.metadata.create_all(engine)
    sess = sessionmaker(bind=engine)()
    try:
        rec = MediaStatus(media_kind="calibre", item_id=10, status="reading", progress_pct=45)
        sess.add(rec)
        sess.commit()
        fetched = sess.query(MediaStatus).filter_by(media_kind="calibre", item_id=10).first()
        assert fetched is not None
        assert fetched.to_dict()["status"] == "reading"
        assert fetched.to_dict()["progress_pct"] == 45
    finally:
        sess.close()
        engine.dispose()

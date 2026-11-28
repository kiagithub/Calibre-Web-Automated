# Calibre-Web Automated – fork of Calibre-Web
# SPDX-License-Identifier: GPL-3.0-or-later

"""SPA entrypoint and JSON APIs (/api/v2/...) for the modernized React + Tailwind frontend."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import bleach
from flask import Blueprint, Response, abort, current_app, jsonify, request, send_from_directory, url_for
from flask_wtf.csrf import generate_csrf
from sqlalchemy.orm import joinedload

from .. import calibre_db, config, db, logger, ub
from ..cw_login import current_user
from ..external_books.models import ExternalBook
from ..kindle_usb.client import KindleBridgeClient, KindleBridgeError
from ..kindle_usb.service import (
    IMPORT_TARGET_FORMATS,
    SEND_TARGET_FORMATS,
    annotate_library_and_device_books,
    format_bytes,
    import_kindle_book_to_library,
    send_calibre_book_to_kindle,
)
from ..movie_library.models import Movie
from ..usermanagement import user_login_required
from ..wishlist.models import MediaRequest
from .jobs import kindle_jobs
from .thumbnails import get_or_build_webp_thumbnail

spa = Blueprint("spa", __name__)
log = logger.create()

SPA_DIST_DIR = Path(__file__).resolve().parents[1] / "static" / "spa"
ALLOWED_DESC_TAGS = ["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "blockquote", "h3", "h4", "a", "span"]
ALLOWED_DESC_ATTRS = {"a": ["href", "title"]}


def sanitize_description_html(raw_html: str) -> str:
    """Strip unsafe scripts/event handlers from Calibre HTML book descriptions."""
    if not raw_html:
        return ""
    return bleach.clean(
        raw_html,
        tags=ALLOWED_DESC_TAGS,
        attributes=ALLOWED_DESC_ATTRS,
        protocols=["http", "https"],
        strip=True,
    )


@spa.after_request
def _add_security_headers(resp: Response) -> Response:
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return resp


def spa_is_built() -> bool:
    return (SPA_DIST_DIR / "index.html").is_file()


def _serialize_calibre_card(book: Any, on_kindle: bool = False) -> dict[str, Any]:
    authors = [a.name.replace("|", ",") for a in (getattr(book, "authors", None) or [])]
    formats = [str(d.format).upper() for d in (getattr(book, "data", None) or []) if getattr(d, "format", None)]
    rating = None
    if getattr(book, "ratings", None):
        raw_r = book.ratings[0].rating
        if raw_r:
            rating = round(raw_r / 2.0, 1)
    return {
        "id": int(book.id),
        "source": "calibre",
        "media_type": "ebook",
        "title": book.title or "Untitled",
        "authors": authors,
        "formats": formats,
        "rating": rating,
        "has_cover": bool(getattr(book, "has_cover", False)),
        "cover_url": url_for("spa.serve_thumb", kind="calibre", item_id=book.id) if book.has_cover else None,
        "on_kindle": on_kindle,
        "added_at": book.timestamp.isoformat() if getattr(book, "timestamp", None) else "",
    }


def _serialize_personal_card(book: ExternalBook) -> dict[str, Any]:
    return {
        "id": int(book.id),
        "source": "personal",
        "media_type": book.media_type or "physical",
        "title": book.title or "Untitled",
        "authors": book.authors,
        "formats": [book.media_type.replace("_", " ").title()],
        "rating": round(book.personal_rating / 2.0, 1) if book.personal_rating else None,
        "has_cover": bool(book.cover_filename),
        "cover_url": url_for("spa.serve_thumb", kind="personal", item_id=book.id) if book.cover_filename else None,
        "on_kindle": book.media_type == "kindle",
        "added_at": book.created_at.isoformat() if book.created_at else "",
    }


def _serialize_movie_card(movie: Movie) -> dict[str, Any]:
    return {
        "id": int(movie.id),
        "title": movie.title or "Untitled",
        "tagline": getattr(movie, "tagline", "") or "",
        "overview": (movie.overview or "")[:240],
        "release_year": (movie.release_date or "")[:4],
        "release_date": movie.release_date or "",
        "director": movie.director or "",
        "media_format": movie.media_format or "",
        "location": movie.location or "",
        "rating": round(movie.personal_rating / 2.0, 1) if movie.personal_rating else (
            round(float(movie.tmdb_rating) / 2.0, 1) if movie.tmdb_rating else None
        ),
        "runtime": movie.runtime,
        "has_poster": bool(movie.poster_filename),
        "poster_url": url_for("spa.serve_thumb", kind="movie", item_id=movie.id) if movie.poster_filename else None,
        "backdrop_url": f"/movies/{movie.id}/backdrop" if getattr(movie, "backdrop_filename", "") else None,
        "added_at": movie.created_at.isoformat() if movie.created_at else "",
    }


@spa.route("/app/", defaults={"subpath": ""})
@spa.route("/app/<path:subpath>")
@user_login_required
def serve_spa(subpath: str):
    if not spa_is_built():
        abort(404)
    if subpath and (SPA_DIST_DIR / subpath).is_file():
        return send_from_directory(str(SPA_DIST_DIR), subpath)
    return send_from_directory(str(SPA_DIST_DIR), "index.html")


@spa.route("/api/v2/me", methods=["GET"])
@user_login_required
def api_me():
    calibre_count = calibre_db.session.query(db.Books).count()
    personal_count = ub.session.query(ExternalBook).count()
    movies_count = ub.session.query(Movie).count()
    wishlist_open = ub.session.query(MediaRequest).filter(MediaRequest.status.in_(("pending", "approved"))).count()
    return jsonify(
        {
            "user": {
                "id": getattr(current_user, "id", None),
                "name": getattr(current_user, "name", "User"),
                "is_admin": bool(current_user.role_admin()),
                "can_edit": bool(current_user.role_edit() or current_user.role_admin()),
                "can_delete": bool(current_user.role_delete_books() or current_user.role_admin()),
                "can_upload": bool(current_user.role_upload() or current_user.role_admin()),
                "can_download": bool(current_user.role_download() or current_user.role_admin()),
            },
            "csrf_token": generate_csrf(),
            "counts": {
                "books": calibre_count + personal_count,
                "calibre_books": calibre_count,
                "personal_books": personal_count,
                "movies": movies_count,
                "wishlist_open": wishlist_open,
            },
        }
    )


@spa.route("/api/v2/home", methods=["GET"])
@user_login_required
def api_home():
    calibre_recent = (
        calibre_db.session.query(db.Books)
        .options(joinedload(db.Books.authors), joinedload(db.Books.data), joinedload(db.Books.ratings))
        .order_by(db.Books.timestamp.desc())
        .limit(12)
        .all()
    )
    personal_recent = ub.session.query(ExternalBook).order_by(ExternalBook.created_at.desc()).limit(12).all()
    movies_recent = ub.session.query(Movie).order_by(Movie.created_at.desc()).limit(12).all()

    books = [_serialize_calibre_card(b) for b in calibre_recent] + [_serialize_personal_card(b) for b in personal_recent]
    books.sort(key=lambda item: item.get("added_at") or "", reverse=True)

    return jsonify(
        {
            "recent_books": books[:12],
            "recent_movies": [_serialize_movie_card(m) for m in movies_recent],
        }
    )


@spa.route("/api/v2/books", methods=["GET"])
@user_login_required
def api_books():
    q = (request.args.get("q") or "").strip().lower()
    source = (request.args.get("source") or "all").strip().lower()
    sort = (request.args.get("sort") or "recent").strip().lower()

    items: list[dict[str, Any]] = []
    if source in ("all", "calibre"):
        calibre_books = (
            calibre_db.session.query(db.Books)
            .options(joinedload(db.Books.authors), joinedload(db.Books.data), joinedload(db.Books.ratings))
            .order_by(db.Books.timestamp.desc())
            .all()
        )
        for b in calibre_books:
            card = _serialize_calibre_card(b)
            if not q or q in card["title"].lower() or any(q in a.lower() for a in card["authors"]):
                items.append(card)

    if source in ("all", "personal"):
        personal_books = ub.session.query(ExternalBook).order_by(ExternalBook.created_at.desc()).all()
        for b in personal_books:
            card = _serialize_personal_card(b)
            if not q or q in card["title"].lower() or any(q in a.lower() for a in card["authors"]):
                items.append(card)

    if sort == "title":
        items.sort(key=lambda x: (x.get("title") or "").lower())
    else:
        items.sort(key=lambda x: x.get("added_at") or "", reverse=True)

    return jsonify({"books": items, "total": len(items)})


@spa.route("/api/v2/books/calibre/<int:book_id>", methods=["GET"])
@user_login_required
def api_calibre_book_detail(book_id: int):
    book = (
        calibre_db.session.query(db.Books)
        .options(
            joinedload(db.Books.authors),
            joinedload(db.Books.data),
            joinedload(db.Books.tags),
            joinedload(db.Books.publishers),
            joinedload(db.Books.comments),
            joinedload(db.Books.ratings),
            joinedload(db.Books.identifiers),
            joinedload(db.Books.series),
        )
        .filter(db.Books.id == book_id)
        .first()
    )
    if book is None:
        abort(404)

    formats = []
    for d in book.data or []:
        fmt = str(d.format).lower()
        formats.append(
            {
                "format": fmt.upper(),
                "size": d.uncompressed_size,
                "size_display": format_bytes(d.uncompressed_size),
                "download_url": f"/download/{book.id}/{fmt}/{book.id}.{fmt}",
                "read_url": f"/read/{book.id}/{fmt}" if fmt in ("epub", "pdf", "txt") else None,
            }
        )

    pubdate = ""
    if getattr(book, "pubdate", None) and getattr(book.pubdate, "year", 101) > 101:
        pubdate = book.pubdate.strftime("%Y-%m-%d")

    return jsonify(
        {
            "id": int(book.id),
            "source": "calibre",
            "title": book.title,
            "authors": [a.name.replace("|", ",") for a in (book.authors or [])],
            "description": sanitize_description_html(book.comments[0].text) if book.comments else "",
            "publisher": book.publishers[0].name if book.publishers else "",
            "pubdate": pubdate,
            "tags": [t.name for t in (book.tags or [])],
            "series": book.series[0].name if book.series else "",
            "series_index": book.series_index if book.series else None,
            "rating": round(book.ratings[0].rating / 2.0, 1) if (book.ratings and book.ratings[0].rating) else None,
            "identifiers": [{"type": i.type, "val": i.val} for i in (book.identifiers or [])],
            "formats": formats,
            "cover_url": f"/cover/{book.id}/lg" if book.has_cover else None,
            "edit_url": f"/admin/book/{book.id}",
        }
    )


@spa.route("/api/v2/books/personal/<int:book_id>", methods=["GET"])
@user_login_required
def api_personal_book_detail(book_id: int):
    book = ub.session.get(ExternalBook, book_id)
    if book is None:
        abort(404)
    return jsonify(
        {
            "id": int(book.id),
            "source": "personal",
            "title": book.title,
            "authors": book.authors,
            "media_type": book.media_type,
            "description": book.description or "",
            "publisher": book.publisher or "",
            "pubdate": book.published_date or "",
            "tags": book.tag_names,
            "series": book.series or "",
            "series_index": book.series_index or "",
            "rating": round(book.personal_rating / 2.0, 1) if book.personal_rating else None,
            "location": book.location or "",
            "condition": book.condition or "",
            "notes": book.notes or "",
            "isbn_13": book.isbn_13 or "",
            "asin": book.asin or "",
            "cover_url": f"/books/personal/{book.id}/cover" if book.cover_filename else None,
            "edit_url": f"/books/personal/{book.id}/edit",
        }
    )


@spa.route("/api/v2/movies", methods=["GET"])
@user_login_required
def api_movies():
    q = (request.args.get("q") or "").strip().lower()
    fmt = (request.args.get("format") or "").strip()
    sort = (request.args.get("sort") or "recent").strip().lower()

    rows = ub.session.query(Movie).order_by(Movie.created_at.desc()).all()
    items = []
    for m in rows:
        if fmt and m.media_format != fmt:
            continue
        if q and q not in (m.title or "").lower() and q not in (m.director or "").lower():
            continue
        items.append(_serialize_movie_card(m))

    if sort == "title":
        items.sort(key=lambda x: (x.get("title") or "").lower())
    elif sort == "release":
        items.sort(key=lambda x: x.get("release_date") or "", reverse=True)
    elif sort == "rating":
        items.sort(key=lambda x: x.get("rating") or 0, reverse=True)

    return jsonify({"movies": items, "total": len(items)})


@spa.route("/api/v2/movies/<int:movie_id>", methods=["GET"])
@user_login_required
def api_movie_detail(movie_id: int):
    movie = ub.session.get(Movie, movie_id)
    if movie is None:
        abort(404)
    return jsonify(
        {
            "id": int(movie.id),
            "title": movie.title,
            "tagline": getattr(movie, "tagline", "") or "",
            "overview": movie.overview or "",
            "release_date": movie.release_date or "",
            "runtime": movie.runtime,
            "director": movie.director or "",
            "cast_members": movie.cast_members or "",
            "genres": movie.genres or "",
            "content_rating": movie.content_rating or "",
            "media_format": movie.media_format or "",
            "location": movie.location or "",
            "edition": movie.edition or "",
            "condition": movie.condition or "",
            "notes": movie.notes or "",
            "personal_rating": round(movie.personal_rating / 2.0, 1) if movie.personal_rating else None,
            "tmdb_rating": movie.tmdb_rating,
            "trailer_url": getattr(movie, "trailer_url", "") or "",
            "poster_url": f"/movies/{movie.id}/poster" if movie.poster_filename else None,
            "backdrop_url": f"/movies/{movie.id}/backdrop" if getattr(movie, "backdrop_filename", "") else None,
            "edit_url": f"/movies/{movie.id}/edit",
        }
    )


@spa.route("/api/v2/wishlist", methods=["GET"])
@user_login_required
def api_wishlist():
    rows = ub.session.query(MediaRequest).order_by(MediaRequest.created_at.desc()).limit(100).all()
    items = [
        {
            "id": int(r.id),
            "title": r.title,
            "authors_or_director": getattr(r, "authors_or_director", "") or "",
            "content_type": r.content_type,
            "status": r.status,
            "notes": r.notes or "",
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }
        for r in rows
    ]
    return jsonify({"items": items, "total": len(items)})


@spa.route("/api/v2/kindle", methods=["GET"])
@user_login_required
def api_kindle_overview():
    client = KindleBridgeClient()
    health = client.health()
    status_snapshot = client.get_device() if health.get("reachable") else {}
    if status_snapshot.get("warning") and not health.get("warning"):
        health["warning"] = status_snapshot["warning"]

    books_state = (
        client.list_books()
        if (health.get("reachable") and status_snapshot.get("connected"))
        else {"connected": False, "device": None, "books": [], "error": health.get("error")}
    )

    all_calibre = (
        calibre_db.session.query(db.Books)
        .options(joinedload(db.Books.authors), joinedload(db.Books.data), joinedload(db.Books.identifiers))
        .order_by(db.Books.timestamp.desc())
        .all()
    )
    all_external = ub.session.query(ExternalBook).all()

    device_books, on_device_ids = annotate_library_and_device_books(
        books_state.get("books") or [],
        all_calibre,
        external_books=all_external,
    )

    device = books_state.get("device")
    storage = None
    if device and device.get("total_bytes"):
        total = device["total_bytes"]
        free = device.get("free_bytes") or 0
        used = max(total - free, 0)
        storage = {
            "total": format_bytes(total),
            "free": format_bytes(free),
            "used": format_bytes(used),
            "used_pct": min(max(int(round((used / total) * 100)), 0), 100) if total > 0 else 0,
        }

    return jsonify(
        {
            "bridge_configured": client.is_configured,
            "bridge_url": client.base_url,
            "health": health,
            "connected": bool(books_state.get("connected")),
            "device": device,
            "storage": storage,
            "device_books": device_books,
            "library_books": [_serialize_calibre_card(b, on_kindle=(b.id in on_device_ids)) for b in all_calibre[:100]],
            "send_formats": list(SEND_TARGET_FORMATS),
            "import_formats": list(IMPORT_TARGET_FORMATS),
            "jobs": kindle_jobs.list_jobs(),
        }
    )


@spa.route("/api/v2/kindle/jobs", methods=["GET"])
@user_login_required
def api_kindle_jobs():
    return jsonify({"jobs": kindle_jobs.list_jobs()})


@spa.route("/api/v2/kindle/import", methods=["POST"])
@user_login_required
def api_kindle_async_import():
    if not (current_user.role_upload() or current_user.role_edit() or current_user.role_admin()):
        abort(403)
    payload = request.get_json(silent=True) or {}
    device_path = str(payload.get("path") or "").strip()
    if not device_path:
        return jsonify({"ok": False, "error": "path is required"}), 400
    title = str(payload.get("title") or "").strip() or Path(device_path).stem
    raw_authors = payload.get("authors") or []
    authors = [str(a).strip() for a in raw_authors if str(a).strip()] if isinstance(raw_authors, list) else []
    convert_to = str(payload.get("convert_to") or "original").strip()
    app_obj = current_app._get_current_object()

    def _task() -> dict[str, Any]:
        with app_obj.app_context():
            res = import_kindle_book_to_library(
                device_path,
                convert_to=convert_to,
                title=title,
                authors=authors,
                client=KindleBridgeClient(),
            )
            try:
                calibre_db.session.expire_all()
            except Exception:
                pass
            extras = []
            if res.get("metadata_enriched"):
                extras.append("metadata")
            if res.get("has_cover"):
                extras.append("cover")
            extra_str = f" with {' & '.join(extras)}" if extras else ""
            res["message"] = f"Imported '{res.get('title') or title}' ({res.get('format')}){extra_str}."
            return res

    job = kindle_jobs.submit(kind="import", title=title, fn=_task, meta={"path": device_path})
    return jsonify({"ok": True, "job": job}), 202


@spa.route("/api/v2/kindle/send/<int:book_id>", methods=["POST"])
@user_login_required
def api_kindle_async_send(book_id: int):
    if not (current_user.role_download() or current_user.role_edit() or current_user.role_admin()):
        abort(403)
    book = (
        calibre_db.session.query(db.Books)
        .options(joinedload(db.Books.authors), joinedload(db.Books.data))
        .filter(db.Books.id == book_id)
        .first()
    )
    if book is None:
        abort(404)
    payload = request.get_json(silent=True) or {}
    target_format = str(payload.get("format") or "azw3").strip()
    title = book.title or f"Book #{book_id}"
    app_obj = current_app._get_current_object()

    def _task() -> dict[str, Any]:
        with app_obj.app_context():
            fresh_book = (
                calibre_db.session.query(db.Books)
                .options(joinedload(db.Books.authors), joinedload(db.Books.data))
                .filter(db.Books.id == book_id)
                .first()
            )
            if fresh_book is None:
                raise RuntimeError("Book not found")
            res = send_calibre_book_to_kindle(fresh_book, target_format=target_format, client=KindleBridgeClient())
            res["message"] = f"Sent '{res['title']}' ({res['format']}) to Kindle."
            return res

    job = kindle_jobs.submit(kind="send", title=title, fn=_task, meta={"book_id": book_id, "format": target_format})
    return jsonify({"ok": True, "job": job}), 202


@spa.route("/api/v2/kindle/delete", methods=["POST"])
@user_login_required
def api_kindle_delete():
    if not (current_user.role_delete_books() or current_user.role_edit() or current_user.role_admin()):
        abort(403)
    payload = request.get_json(silent=True) or {}
    path = str(payload.get("path") or "").strip()
    if not path:
        return jsonify({"ok": False, "error": "path is required"}), 400
    try:
        KindleBridgeClient().delete_books([path])
    except KindleBridgeError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    return jsonify({"ok": True, "message": "Removed book from Kindle."})


@spa.route("/api/v2/kindle/eject", methods=["POST"])
@user_login_required
def api_kindle_eject():
    if not (current_user.role_download() or current_user.role_edit() or current_user.role_admin()):
        abort(403)
    try:
        KindleBridgeClient().eject()
    except KindleBridgeError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    return jsonify({"ok": True, "message": "Kindle ejected safely."})


@spa.route("/api/v2/thumb/<kind>/<int:item_id>", methods=["GET"])
@user_login_required
def serve_thumb(kind: str, item_id: int):
    source: Path | None = None
    if kind == "calibre":
        book = calibre_db.session.query(db.Books).filter(db.Books.id == item_id).first()
        if book and book.has_cover:
            source = Path(config.get_book_path()) / book.path / "cover.jpg"
    elif kind == "personal":
        book = ub.session.get(ExternalBook, item_id)
        if book and book.cover_filename:
            source = Path(ub.app_DB_path).parent / "external_book_covers" / book.cover_filename
    elif kind == "movie":
        movie = ub.session.get(Movie, item_id)
        if movie and movie.poster_filename:
            source = Path(ub.app_DB_path).parent / "movie_covers" / movie.poster_filename
    else:
        abort(404)

    result = get_or_build_webp_thumbnail(source) if source else None
    if result is None:
        abort(404)
    data, mime = result
    resp = Response(data, mimetype=mime)
    resp.headers["Cache-Control"] = "public, max-age=604800, immutable"
    return resp

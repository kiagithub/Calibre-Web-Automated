# Calibre-Web Automated – fork of Calibre-Web
# SPDX-License-Identifier: GPL-3.0-or-later

"""Business logic helpers for GhoLib SPA: edition grouping, status, refresh, companions."""

from __future__ import annotations

import os
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path
from typing import Any
from urllib.parse import quote

from .. import config, logger
from ..kindle_usb.service import (
    build_opf_and_cover_from_candidate,
    fetch_online_metadata_and_cover,
    normalize_key,
    resolve_calibre_binary,
    search_core_title,
    search_metadata_candidates,
)

log = logger.create()


def work_group_key(title: str, authors: list[str] | None = None) -> str:
    """Compute a stable normalized work key for grouping owned editions of the same book."""
    core = normalize_key(search_core_title(title or ""))
    first_author = ""
    if authors:
        parts = normalize_key(authors[0]).split()
        first_author = parts[-1] if parts else ""
    return f"{core}::{first_author}" if first_author else core


def group_book_editions(cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group multiple owned editions (Calibre + Personal/Kindle/Physical/Audiobook) under one work card."""
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    order: list[str] = []
    for card in cards:
        key = work_group_key(card.get("title", ""), card.get("authors"))
        if key not in groups:
            order.append(key)
        groups[key].append(card)

    merged: list[dict[str, Any]] = []
    for key in order:
        editions = groups[key]
        # Prefer a card with a cover, then Calibre over Personal
        primary = max(
            editions,
            key=lambda c: (1 if c.get("has_cover") else 0, 1 if c.get("source") == "calibre" else 0),
        )
        combined = dict(primary)
        all_formats: list[str] = []
        seen_fmt: set[str] = set()
        for ed in editions:
            for fmt in ed.get("formats") or []:
                if fmt not in seen_fmt:
                    seen_fmt.add(fmt)
                    all_formats.append(fmt)
        combined["formats"] = all_formats
        combined["on_kindle"] = any(bool(ed.get("on_kindle")) for ed in editions)
        combined["edition_count"] = len(editions)
        combined["editions"] = [
            {
                "id": ed["id"],
                "source": ed["source"],
                "media_type": ed["media_type"],
                "formats": ed.get("formats") or [],
                "location": ed.get("location") or "",
            }
            for ed in editions
        ]
        # Preserve highest rating or active status across editions
        ratings = [ed["rating"] for ed in editions if ed.get("rating") is not None]
        if ratings and combined.get("rating") is None:
            combined["rating"] = max(ratings)
        merged.append(combined)
    return merged


def group_movie_editions(cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group multiple physical/digital copies of the same movie (e.g. 4K UHD + Blu-ray)."""
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    order: list[str] = []
    for card in cards:
        key = f"{normalize_key(card.get('title', ''))}::{card.get('release_year') or ''}"
        if key not in groups:
            order.append(key)
        groups[key].append(card)

    merged: list[dict[str, Any]] = []
    for key in order:
        editions = groups[key]
        primary = max(editions, key=lambda c: (1 if c.get("has_poster") else 0, 1 if c.get("media_format") == "4K UHD" else 0))
        combined = dict(primary)
        formats = []
        for ed in editions:
            fmt = ed.get("media_format")
            if fmt and fmt not in formats:
                formats.append(fmt)
        combined["all_formats"] = formats
        combined["edition_count"] = len(editions)
        combined["editions"] = [
            {
                "id": ed["id"],
                "media_format": ed.get("media_format") or "",
                "location": ed.get("location") or "",
            }
            for ed in editions
        ]
        merged.append(combined)
    return merged


def companion_deep_links(*, title: str, kind: str) -> list[dict[str, str]]:
    """Build deep-search links to Plex, Jellyfin, Audiobookshelf, or Grimmory when configured."""
    q = quote((title or "").strip())
    links: list[dict[str, str]] = []
    if kind == "movie":
        plex = os.environ.get("PLEX_URL", "").strip().rstrip("/")
        jellyfin = os.environ.get("JELLYFIN_URL", "").strip().rstrip("/")
        if plex.startswith(("http://", "https://")):
            links.append({"name": "Plex", "url": f"{plex}/web/index.html#!/search?query={q}"})
        if jellyfin.startswith(("http://", "https://")):
            links.append({"name": "Jellyfin", "url": f"{jellyfin}/web/index.html#!/search.html?query={q}"})
    elif kind == "book":
        abs_url = os.environ.get("AUDIOBOOKSHELF_URL", "").strip().rstrip("/")
        grimmory = os.environ.get("GRIMMORY_URL", "").strip().rstrip("/")
        if abs_url.startswith(("http://", "https://")):
            links.append({"name": "Audiobookshelf", "url": f"{abs_url}/search?q={q}"})
        if grimmory.startswith(("http://", "https://")):
            links.append({"name": "Grimmory", "url": f"{grimmory}/?q={q}"})
    return links


def _extract_book_authors_and_asin(book: Any) -> tuple[list[str], str]:
    authors = [a.name.replace("|", ",") for a in (getattr(book, "authors", None) or [])]
    asin = ""
    for ident in getattr(book, "identifiers", None) or []:
        if str(getattr(ident, "type", "")).lower() in ("amazon", "mobi-asin"):
            asin = str(getattr(ident, "val", "") or "").strip().upper()
            break
    return authors, asin


def list_calibre_book_metadata_candidates(
    book: Any,
    *,
    query_override: str = "",
) -> dict[str, Any]:
    """Return ranked online metadata candidates for a Calibre book (Kindle/Amazon prioritized first)."""
    authors, asin = _extract_book_authors_and_asin(book)
    core = search_core_title(book.title or "")
    default_query = f"{core} {authors[0]}".strip() if authors else core
    effective_query = (query_override or "").strip() or default_query
    candidates = search_metadata_candidates(
        title=book.title or "",
        authors=authors,
        asin=asin,
        query_override=(query_override or "").strip(),
    )
    return {
        "query": effective_query,
        "asin": asin,
        "candidates": candidates,
    }


def refresh_calibre_book_metadata(
    book: Any,
    *,
    candidate: dict[str, Any] | None = None,
    library_root: Path | None = None,
    calibredb_path: str | None = None,
) -> dict[str, Any]:
    """Re-fetch online metadata & cover (or apply a chosen candidate) for a Calibre book via calibredb."""
    calibredb_bin = resolve_calibre_binary("calibredb", calibredb_path)
    if not calibredb_bin:
        raise RuntimeError("calibredb binary not found.")

    lib_dir = library_root
    if lib_dir is None:
        raw_path = config.get_book_path()
        lib_dir = Path(raw_path) if raw_path else None
    if not lib_dir or not lib_dir.is_dir():
        raise RuntimeError("Calibre library directory not found.")

    authors, asin = _extract_book_authors_and_asin(book)

    with tempfile.TemporaryDirectory(prefix="gholib-refresh-") as tmpdir:
        if candidate:
            opf_path, cover_path, resolved_title = build_opf_and_cover_from_candidate(
                candidate,
                fallback_title=book.title or "",
                fallback_authors=authors,
                asin=asin,
                dest_dir=Path(tmpdir),
            )
        else:
            opf_path, cover_path, resolved_title = fetch_online_metadata_and_cover(
                title=book.title or "",
                authors=authors,
                asin=asin,
                dest_dir=Path(tmpdir),
            )
        if opf_path is None and cover_path is None:
            return {"updated": False, "has_cover": False, "title": book.title, "message": "No online metadata match found."}

        cmd = [calibredb_bin, "set_metadata", str(book.id)]
        if opf_path is not None:
            cmd.append(str(opf_path))
        if cover_path is not None:
            cmd.extend(["--field", f"cover:{cover_path}"])
        cmd.append(f"--library-path={lib_dir}")
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60, check=False)
        if proc.returncode != 0:
            raise RuntimeError((proc.stderr or proc.stdout or "calibredb set_metadata failed")[:300])

        source_label = ""
        if candidate and candidate.get("source_name"):
            source_label = f" from {candidate['source_name']}"
        return {
            "updated": True,
            "has_cover": cover_path is not None,
            "metadata_enriched": opf_path is not None,
            "title": resolved_title or book.title,
            "message": f"Refreshed metadata{' & cover' if cover_path else ''}{source_label} for '{resolved_title or book.title}'.",
        }

# Calibre-Web Automated – fork of Calibre-Web
# SPDX-License-Identifier: GPL-3.0-or-later

"""SQLAlchemy models for GhoLib reading/watching status and progress tracking."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Integer, String, UniqueConstraint

from ..ub import Base

BOOK_STATUSES = ("unread", "reading", "finished", "dnf")
MOVIE_STATUSES = ("unwatched", "watching", "watched")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class MediaStatus(Base):
    """Per-item reading/watching status and progress percentage stored in app.db."""

    __tablename__ = "media_status"
    __table_args__ = (UniqueConstraint("media_kind", "item_id", name="uq_media_status_item"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    media_kind = Column(String(20), nullable=False, index=True)  # calibre | personal | movie
    item_id = Column(Integer, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="unread", index=True)
    progress_pct = Column(Integer, nullable=False, default=0)
    finished_at = Column(String(32), nullable=False, default="")
    updated_at = Column(DateTime, nullable=False, default=_utc_now, onupdate=_utc_now)

    def to_dict(self) -> dict:
        return {
            "media_kind": self.media_kind,
            "item_id": int(self.item_id),
            "status": self.status,
            "progress_pct": int(self.progress_pct or 0),
            "finished_at": self.finished_at or "",
            "updated_at": self.updated_at.isoformat() if self.updated_at else "",
        }

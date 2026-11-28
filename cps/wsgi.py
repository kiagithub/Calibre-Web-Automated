# Calibre-Web Automated – fork of Calibre-Web
# SPDX-License-Identifier: GPL-3.0-or-later

"""WSGI application factory for Gunicorn (multi-threaded gthread worker)."""

from __future__ import annotations

import sys

from . import create_app, limiter
from .jinjia import jinjia
from .main import request_username


def build_wsgi_app():
    saved_argv = sys.argv
    try:
        sys.argv = ["cps.py"]
        app = create_app()
    finally:
        sys.argv = saved_argv

    from .about import about
    from .admin import admi
    from .catalog.routes import catalog
    from .cwa_functions import (
        convert_library,
        cwa_check_status,
        cwa_internal,
        cwa_logs,
        cwa_settings,
        cwa_stats,
        epub_fixer,
        library_refresh,
        profile_pictures,
        switch_theme,
    )
    from .duplicates import duplicates
    from .editbooks import editbook
    from .error_handler import init_errorhandler
    from .external_books.routes import external_books
    from .gdrive import gdrive
    from .kindle_usb.routes import kindle_usb
    from .media.links import library_links
    from .media_api.routes import media_api
    from .movie_library.routes import movies
    from .opds import opds
    from .remotelogin import remotelogin
    from .search import search
    from .search_metadata import meta
    from .shelf import shelf
    from .spa.routes import spa
    from .tasks_status import tasks
    from .web import web
    from .wishlist.routes import wishlist

    init_errorhandler()

    for bp in (
        switch_theme,
        library_refresh,
        convert_library,
        epub_fixer,
        cwa_stats,
        cwa_check_status,
        cwa_settings,
        cwa_logs,
        profile_pictures,
        cwa_internal,
        search,
        tasks,
        web,
        opds,
        jinjia,
        about,
        shelf,
        admi,
        remotelogin,
        meta,
        gdrive,
        editbook,
        duplicates,
        movies,
        external_books,
        catalog,
        wishlist,
        media_api,
        kindle_usb,
        spa,
    ):
        app.register_blueprint(bp)

    if limiter is not None:
        limiter.limit("3/minute", key_func=request_username)(opds)

    app.context_processor(lambda: {"library_links": library_links()})
    return app


application = build_wsgi_app()

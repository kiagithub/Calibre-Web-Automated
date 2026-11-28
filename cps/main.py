# -*- coding: utf-8 -*-
# Calibre-Web Automated – fork of Calibre-Web
# Copyright (C) 2018-2025 Calibre-Web contributors
# Copyright (C) 2024-2025 Calibre-Web Automated contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# See CONTRIBUTORS for full list of authors.

import sys

from . import create_app, limiter
from .jinjia import jinjia
from flask import request, g


def request_username():
    return request.authorization.username


def main():
    app = create_app()

    from .cwa_functions import switch_theme, library_refresh, convert_library, epub_fixer, cwa_stats, cwa_check_status, cwa_settings, cwa_logs, profile_pictures, cwa_internal
    from .web import web
    from .opds import opds
    from .admin import admi
    from .gdrive import gdrive
    from .editbooks import editbook
    from .about import about
    from .search import search
    from .search_metadata import meta
    from .shelf import shelf
    from .tasks_status import tasks
    from .error_handler import init_errorhandler
    from .remotelogin import remotelogin
    from .duplicates import duplicates
    from .movie_library.routes import movies
    from .external_books.routes import external_books
    from .catalog.routes import catalog
    from .wishlist.routes import wishlist
    from .media_api.routes import media_api
    from .kindle_usb.routes import kindle_usb
    from .spa.routes import spa

    from . import web_server
    init_errorhandler()


    # CWA Blueprints
    app.register_blueprint(switch_theme)
    app.register_blueprint(library_refresh)
    app.register_blueprint(convert_library)
    app.register_blueprint(epub_fixer)
    app.register_blueprint(cwa_stats)
    app.register_blueprint(cwa_check_status)
    app.register_blueprint(cwa_settings)
    app.register_blueprint(cwa_logs)
    app.register_blueprint(profile_pictures)
    app.register_blueprint(cwa_internal)

    # Core + Home Library Blueprints
    app.register_blueprint(search)
    app.register_blueprint(tasks)
    app.register_blueprint(web)
    app.register_blueprint(opds)
    if limiter is not None:
        limiter.limit("3/minute", key_func=request_username)(opds)
    app.register_blueprint(jinjia)
    app.register_blueprint(about)
    app.register_blueprint(shelf)
    app.register_blueprint(admi)
    app.register_blueprint(remotelogin)
    app.register_blueprint(meta)
    app.register_blueprint(gdrive)
    app.register_blueprint(editbook)
    app.register_blueprint(duplicates)
    app.register_blueprint(movies)
    app.register_blueprint(external_books)
    app.register_blueprint(catalog)
    app.register_blueprint(wishlist)
    app.register_blueprint(media_api)
    app.register_blueprint(kindle_usb)
    app.register_blueprint(spa)

    from .media.links import library_links
    app.context_processor(lambda: {"library_links": library_links()})
    success = web_server.start()
    sys.exit(0 if success else 1)

# Home Library Revamp Plan (`kia-revamp`)

This document outlines the architecture, UI/UX, Docker, and codebase revamp for **Home Library** after branching cleanly away from upstream Calibre-Web-Automated (CWA).

**Baseline branch:** `kia-calibre-poc` (pushed to `origin`)  
**Revamp branch:** `kia-revamp`

---

## 1. Audit Findings — What Is Slowing Us Down Today

### Frontend & UI Bloat
- **9 stacked CSS files** loaded on every page (`bootstrap.min.css` v3 from 2016 + `style.css` + `caliBlur.css` **681 KB** + `caliBlur_override.css` + `layout-refresh.css` + `cwa.css` + `media.css` + `movies.css` + `duplicates-notifications.css`).
- **`caliBlur.css` & `caliBlur.js` (44 KB):** Heavy `backdrop-filter: blur()` repaints, jQuery DOM rewriting on every page load (causes flicker/layout shift), and `!important` specificity wars.
- **Excessive whitespace:** Oversized headers (`clamp(30px, 4vw, 48px)`), wide card/page padding (`28px–56px`, `detail.html` `4rem` padding / `6rem` gap), and sparse grids.
- **12 MB of legacy JS libraries** in `cps/static/js/libs/` (including `moment.min.js`, old Bootstrap 3 plugins, jQuery UI/table plugins).
- **Full-size cover images** (200 KB–2 MB JPEGs) served directly in grid cards instead of lightweight cached WebP thumbnails.

### Docker & Runtime Bloat
- **Heavy base image + 8 s6-overlay services:** `linuxserver/baseimage-ubuntu:noble` runs `cwa-init`, `cwa-auto-library`, `cwa-auto-zipper`, `cwa-checksum-backfill`, `cwa-ingest-service`, `cwa-process-recovery`, `metadata-change-detector`, and `svc-calibre-web-automated`.
- **Slow rebuilds & huge image:** Installs `deadsnakes` PPA twice, compiles `lsof` from source, bundles `kepubify`, `unrar`, `imagemagick`, `ghostscript`, `nano`, full X11/Mesa/Qt6 libraries, and `5.8 MB` of 30+ unused translation packs.
- **Unused Python dependencies (`requirements.txt`):** Google Drive (`PyDrive2`, `google-api-python-client`, `oauth2client`), Gmail OAuth, LDAP (`python-ldap`, `Flask-SimpleLDAP`), Goodreads (dead API), Kobo (`curl-cffi`, `jsonschema`), `scholarly`, `comicapi`, `py7zr`, plus both `tornado` and `gevent`.
- **Single-process Gevent server:** Blocking calls (`calibredb`, `ebook-convert`, HTTP metadata/bridge calls) stall other page navigations.

---

## 2. Proposed Revamp Architecture

### Pillar A — Modern, Compact, Snappy UI
- **Visual Direction:** Clean, high-density media library aesthetic (inspired by modern Plex/Jellyfin/Linear dark & light themes):
  - **Slim fixed sidebar** (`210px`, collapsible on mobile) with direct links: Home, Books, Movies, Kindle USB (with live badge), Wishlist, Shelves, Settings.
  - **Compact top bar** (`52px`) with instant global search (`/` shortcut), quick-add menu, and user menu.
  - **Tighter spacing & higher density:** Cut header/section padding by ~50–60%, compact 2:3 cover grid (`6–8` cards per row on desktop, `3` on mobile) with crisp hover quick-actions and zero `backdrop-filter` scroll jank.
  - **Fast perceived navigation:** Lightweight WebP cover thumbnails (`240×360`, cached with `Cache-Control: immutable`), lazy loading, and instant AJAX/partial updates for actions (Kindle import/send, read toggle, ratings, filters).
- **Implementation Options (Decision #1 below):**
  - **Option A1 (Recommended — Fast & Clean):** Rip out Bootstrap 3 + `caliBlur` + jQuery hacks on our primary views; build a single modern **CSS Grid + CSS Variables design system** (`~25 KB` total CSS) + **HTMX / clean vanilla JS** for instant partial page swaps, keeping Flask/Jinja templates simple with zero Node build step.
  - **Option A2 (Full Modern SPA):** New **React/Vite + Tailwind CSS** (or **SvelteKit**) frontend talking to a clean JSON API (`/api/...`). Maximum snappiness (0ms route transitions, instant client-side search/sort), but larger upfront rewrite.

### Pillar B — Leaner, Faster Docker & Runtime
- **Replace `linuxserver/baseimage` + 8 s6 services** with a clean multi-stage **`python:3.13-slim`** (or slim Debian/Ubuntu) image:
  - Keep **only** what Home Library needs: Python 3.13, SQLite3, Calibre CLI (`ebook-convert`, `calibredb`) if local ebook conversion/Calibre DB is kept, and Pillow for fast WebP thumbnails.
  - Drop: `s6-overlay` 8-service sprawl, `lsof` source compile, `kepubify`, `unrar`, `imagemagick`, `ghostscript`, `nano`, `deadsnakes` PPA, and `5.8 MB` of unused locales.
- **Switch WSGI server to Gunicorn (`gthread`, e.g., 2 workers × 4 threads):**
  - Eliminates single-threaded stalls when navigating pages while a Kindle import or metadata search is running.
  - Add proper `.dockerignore` + dependency layer caching so code-only rebuilds take **<5 seconds**.

### Pillar C — Codebase Pruning & Simplification
- **Remove unused upstream CWA / Stock CW subsystems** (confirm in Decision #2):
  - Google Drive sync (`gdrive.py`, `gdriveutils.py`)
  - LDAP & multi-provider OAuth/OIDC (`oauth.py`, `oauth_bb.py`)
  - Kobo sync & `kepubify` (`kobo*.py`, `readingservices.py`)
  - KOReader sync (`koreader/`, `progress_syncing/`, checksum backfill)
  - Upstream CWA update checker, auto-zipper, legacy stats/log viewers, Goodreads/Douban/Lubimyczytac providers.
- **Keep & polish core Home Library features:**
  - Unified **Books** (Calibre + Personal/Kindle/Audiobooks) & **Movies** (TMDB + physical/digital copies)
  - **Kindle USB / MTP** (live detection, instant USB file read, background import/send queue with live progress, ASIN/core-title sync, re-import prompt)
  - **Wishlist**, **Shelves**, **Collection Stats**, **Read-only Media API**, and **English/international metadata providers** (Google Books, Open Library, Hardcover, TMDB).

### Pillar D — Snappy Background Jobs & Media Caching
- **Background worker thread pool** for Kindle imports, format conversions, and metadata enrichment so clicking **Import** on 5 books queues them asynchronously with real-time progress badges and **zero** UI blocking.
- **Thumbnail pipeline:** Generate & cache `240×360` WebP thumbnails for all book covers and movie posters on first access (`Cache-Control: public, max-age=31536000, immutable`).
- **macOS Kindle Bridge polish:** Optional `launchd` auto-start script (`install_launch_agent.sh`) so the Mac USB/MTP bridge starts silently at login without keeping a Terminal tab open.

---

## 3. Execution Phases (After Decisions Are Confirmed)

1. **Phase 1 — Prune & Slim Docker + Dependencies:** Trim `requirements.txt`, remove unused CWA modules/s6 services, switch to Gunicorn (`gthread`), slim `Dockerfile` & `.dockerignore`.
2. **Phase 2 — New Modern Design System & Compact Layout:** Replace `caliBlur` + Bootstrap 3 bloat with the new lean CSS design system, slim sidebar/topbar, dense cover grids, and WebP thumbnail caching.
3. **Phase 3 — Snappy Interactions & Async Kindle Queue:** Add HTMX/partial navigation (or SPA if chosen), async background queue with live progress for Kindle imports/sends, and optional macOS `launchd` bridge installer.
4. **Phase 4 — Verification & Cleanup:** Full unit test pass, Docker build size & startup benchmark, browser desktop/mobile visual & responsiveness check.

---

## 4. Key Decisions to Verify Before Implementation

1. **Frontend stack:**
   - **A1 (Recommended):** Lean Flask/Jinja + new modern CSS design system (no Bootstrap 3 / `caliBlur`) + HTMX for instant SPA-like page swaps (zero Node toolchain, fast to build & maintain).
   - **A2:** Full React + Vite + Tailwind SPA backed by JSON APIs.
2. **Features to prune:** Confirm it's safe to remove **Kobo**, **KOReader**, **Google Drive**, **LDAP/OAuth**, **Comic reader**, **OPDS** (or keep OPDS?), and **non-English translations**.
3. **Calibre library compatibility (`metadata.db`):**
   - **Keep `data/calibre-library/metadata.db` + Calibre CLI** (lets you open the library in Calibre desktop and convert DRM-free formats with `ebook-convert`), OR
   - **Drop Calibre CLI from Docker** (much smaller image ~150 MB instead of ~700 MB, delegating conversion to the Mac bridge's Calibre)?
4. **Auth model:** Keep multi-user login/permissions, or simplify to single-user / optional local login?
5. **macOS Kindle Bridge:** Add a one-command `launchd` background auto-starter so you never have to keep a Terminal tab open?

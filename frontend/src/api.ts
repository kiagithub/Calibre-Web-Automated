export interface UserInfo {
  id: number | null;
  name: string;
  kindle_mail?: string;
  email_configured?: boolean;
  is_admin: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_upload: boolean;
  can_download: boolean;
}

export interface LibraryCounts {
  books: number;
  calibre_books: number;
  personal_books: number;
  movies: number;
  wishlist_open: number;
  highlights?: number;
}

export interface BookHighlight {
  id: number;
  book_title: string;
  book_author: string;
  calibre_book_id: number | null;
  external_book_id: number | null;
  kind: "highlight" | "note" | "bookmark";
  location: string;
  highlighted_at: string;
  content: string;
  note: string;
  source: string;
  created_at: string;
}

export interface CompanionLink {
  label: string;
  url: string;
}

export interface MeResponse {
  user: UserInfo;
  csrf_token: string;
  counts: LibraryCounts;
  companion_links?: CompanionLink[];
}

export interface BookCard {
  id: number;
  source: "calibre" | "personal";
  media_type: string;
  title: string;
  authors: string[];
  formats: string[];
  rating: number | null;
  has_cover: boolean;
  cover_url: string | null;
  on_kindle: boolean;
  status?: string;
  progress_pct?: number;
  location?: string;
  edition_count?: number;
  added_at: string;
}

export interface MovieCard {
  id: number;
  title: string;
  tagline?: string;
  overview?: string;
  release_year: string;
  release_date: string;
  director: string;
  media_format: string;
  all_formats?: string[];
  edition_count?: number;
  location: string;
  rating: number | null;
  runtime: number | null;
  has_poster: boolean;
  poster_url: string | null;
  backdrop_url?: string | null;
  status?: string;
  progress_pct?: number;
  added_at: string;
}

export interface KindleJob {
  id: string;
  kind: "import" | "send";
  title: string;
  status: "queued" | "running" | "done" | "error";
  message: string;
  result: {
    book_id?: number;
    title?: string;
    format?: string;
    mode?: string;
  } | null;
  error: string | null;
  created_at: number;
  finished_at: number | null;
}

export interface KindleBookItem {
  path: string;
  lpath: string;
  title: string;
  clean_title: string;
  authors: string[];
  format: string;
  size: number;
  size_display: string;
  in_library: boolean;
  library_source: "calibre" | "personal" | null;
  library_book_id: number | null;
  is_kfx: boolean;
}

export interface KindleOverview {
  bridge_configured: boolean;
  bridge_url?: string;
  health: {
    reachable: boolean;
    ok: boolean;
    driver: string | null;
    calibre_version: string | null;
    warning: string | null;
    error: string | null;
  };
  connected: boolean;
  device: {
    name: string;
    model: string;
    transport: string;
    supported_formats: string[];
  } | null;
  storage: {
    total: string;
    free: string;
    used: string;
    used_pct: number;
  } | null;
  device_books: KindleBookItem[];
  library_books: BookCard[];
  send_formats: string[];
  import_formats: string[];
  jobs: KindleJob[];
}

let cachedCsrf = "";

export function setCsrfToken(token: string) {
  cachedCsrf = token;
}

export async function apiGet<T>(url: string): Promise<T> {
  const resp = await fetch(url, {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (resp.status === 401 || (resp.redirected && resp.url.includes("/login"))) {
    if (!window.location.pathname.endsWith("/login")) {
      window.location.href = "/app/login";
    }
    throw new Error("Authentication required");
  }
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return resp.json() as Promise<T>;
}

export async function apiPost<T>(url: string, body: Record<string, unknown> = {}): Promise<T> {
  const resp = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-CSRFToken": cachedCsrf,
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data as T;
}

export async function apiPut<T>(url: string, body: Record<string, unknown> = {}): Promise<T> {
  const resp = await fetch(url, {
    method: "PUT",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-CSRFToken": cachedCsrf,
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data as T;
}

export async function apiDelete<T>(url: string): Promise<T> {
  const resp = await fetch(url, {
    method: "DELETE",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-CSRFToken": cachedCsrf,
    },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data as T;
}

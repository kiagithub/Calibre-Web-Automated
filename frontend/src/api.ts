export interface UserInfo {
  id: number | null;
  name: string;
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
}

export interface MeResponse {
  user: UserInfo;
  csrf_token: string;
  counts: LibraryCounts;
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
  location: string;
  rating: number | null;
  runtime: number | null;
  has_poster: boolean;
  poster_url: string | null;
  backdrop_url?: string | null;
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
  if (resp.status === 401) {
    window.location.href = "/login";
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

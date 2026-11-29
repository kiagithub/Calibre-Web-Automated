import { Bookmark, BookOpen, Check, Film, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPut } from "../api";
import { GhoLibEmoji } from "../components/GhoLibMascot";

interface WishlistItem {
  id: number;
  title: string;
  authors: string[];
  director: string;
  authors_or_director: string;
  content_type: string;
  status: string;
  note: string;
  cover_url: string;
  cover_proxy_url: string;
  release_date: string;
  metadata_provider: string;
  created_at: string;
}

interface BookSearchHit {
  title: string;
  authors: string[];
  publisher: string;
  pubdate: string;
  cover_url: string;
  cover_proxy_url: string;
  isbn_13: string;
  asin: string;
  identifiers: Record<string, string>;
  url: string;
  source_id: string;
  source: string;
}

interface MovieSearchHit {
  tmdb_id: number;
  title: string;
  release_date: string;
  overview: string;
  poster_url: string;
  poster_proxy_url: string;
}

export function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchKind, setSearchKind] = useState<"book" | "movie">("book");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [bookHits, setBookHits] = useState<BookSearchHit[]>([]);
  const [movieHits, setMovieHits] = useState<MovieSearchHit[]>([]);
  const [searchError, setSearchError] = useState("");
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});

  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualCreator, setManualCreator] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    apiGet<{ items: WishlistItem[] }>("/api/v2/wishlist")
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError("");
    setStatusMsg("");
    setBookHits([]);
    setMovieHits([]);
    try {
      if (searchKind === "book") {
        const res = await apiGet<{ results: BookSearchHit[] }>(
          `/api/v2/search/books?q=${encodeURIComponent(query.trim())}`
        );
        setBookHits(res.results || []);
        if (!res.results?.length) setSearchError("No online book matches found.");
      } else {
        const res = await apiGet<{ results: MovieSearchHit[]; error?: string }>(
          `/api/v2/search/movies?q=${encodeURIComponent(query.trim())}`
        );
        if (res.error) setSearchError(res.error);
        setMovieHits(res.results || []);
        if (!res.error && !res.results?.length) setSearchError("No TMDB movie matches found.");
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Online search failed");
    } finally {
      setSearching(false);
    }
  };

  const handleAddBookHit = async (hit: BookSearchHit, key: string) => {
    setAddingKey(key);
    setSearchError("");
    try {
      await apiPost("/api/v2/wishlist", {
        content_type: "book",
        title: hit.title,
        authors: hit.authors,
        cover_url: hit.cover_url,
        pubdate: hit.pubdate,
        isbn_13: hit.isbn_13,
        asin: hit.asin,
        identifiers: hit.identifiers,
        metadata_provider: hit.source_id || hit.source,
        metadata_url: hit.url,
      });
      setStatusMsg(`Added "${hit.title}" to wishlist.`);
      setBookHits([]);
      setQuery("");
      load();
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Could not add to wishlist");
    } finally {
      setAddingKey(null);
    }
  };

  const handleAddMovieHit = async (hit: MovieSearchHit, key: string) => {
    setAddingKey(key);
    setSearchError("");
    try {
      await apiPost("/api/v2/wishlist", {
        content_type: "movie",
        tmdb_id: hit.tmdb_id,
        title: hit.title,
        release_date: hit.release_date,
        cover_url: hit.poster_url,
        metadata_provider: "tmdb",
        metadata_id: String(hit.tmdb_id),
      });
      setStatusMsg(`Added "${hit.title}" to wishlist with TMDB metadata.`);
      setMovieHits([]);
      setQuery("");
      load();
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Could not add to wishlist");
    } finally {
      setAddingKey(null);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    setSearchError("");
    try {
      await apiPost("/api/v2/wishlist", {
        content_type: searchKind,
        title: manualTitle.trim(),
        authors_or_director: manualCreator.trim(),
      });
      setManualTitle("");
      setManualCreator("");
      setManualOpen(false);
      setStatusMsg("Added to wishlist.");
      load();
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Could not add to wishlist");
    }
  };

  const handleMarkFulfilled = async (item: WishlistItem) => {
    const nextStatus = item.status === "fulfilled" ? "pending" : "fulfilled";
    await apiPut(`/api/v2/wishlist/${item.id}`, { status: nextStatus });
    load();
  };

  const handleDelete = async (id: number) => {
    await apiDelete(`/api/v2/wishlist/${id}`);
    load();
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-amber-400" /> Wishlist
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Search online book databases or TMDB to add books &amp; movies with full metadata and artwork.
        </p>
      </div>

      {/* Online Search Bar */}
      <div className="rounded-xl bg-[#162133]/90 border border-slate-700/60 p-4 space-y-3">
        <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg bg-[#0f1726] border border-slate-700 p-0.5">
            <button
              type="button"
              onClick={() => {
                setSearchKind("book");
                setMovieHits([]);
                setSearchError("");
              }}
              className={`h-8 px-3 rounded-md inline-flex items-center gap-1.5 font-medium transition-colors ${
                searchKind === "book" ? "bg-amber-400 text-slate-950 font-semibold" : "text-slate-300 hover:text-white"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Book
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchKind("movie");
                setBookHits([]);
                setSearchError("");
              }}
              className={`h-8 px-3 rounded-md inline-flex items-center gap-1.5 font-medium transition-colors ${
                searchKind === "movie" ? "bg-teal-400 text-slate-950 font-semibold" : "text-slate-300 hover:text-white"
              }`}
            >
              <Film className="w-3.5 h-3.5" /> Movie
            </button>
          </div>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchKind === "book"
                  ? "Search books by title, author, or ISBN..."
                  : "Search movies on TMDB..."
              }
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0f1726] border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold leading-none whitespace-nowrap disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Search Online
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="text-[11px] text-slate-400 hover:text-slate-200 px-2"
          >
            {manualOpen ? "Hide manual" : "Manual entry"}
          </button>
        </form>

        {manualOpen && (
          <form onSubmit={handleManualAdd} className="pt-2 border-t border-slate-700/60 flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              required
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Title..."
              className="flex-1 min-w-[180px] h-8 px-3 rounded-lg bg-[#0f1726] border border-slate-700 text-white"
            />
            <input
              type="text"
              value={manualCreator}
              onChange={(e) => setManualCreator(e.target.value)}
              placeholder={searchKind === "movie" ? "Director" : "Author"}
              className="flex-1 min-w-[160px] h-8 px-3 rounded-lg bg-[#0f1726] border border-slate-700 text-white"
            />
            <button
              type="submit"
              className="h-8 px-3.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium"
            >
              Add Manually
            </button>
          </form>
        )}

        {searchError && <div className="text-xs text-rose-300">{searchError}</div>}
        {statusMsg && <div className="text-xs text-emerald-300">{statusMsg}</div>}

        {/* Book Search Results */}
        {bookHits.length > 0 && (
          <div className="pt-2 border-t border-slate-700/60 space-y-2 max-h-80 overflow-y-auto">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Online Book Matches ({bookHits.length})
            </div>
            {bookHits.map((hit, idx) => {
              const key = `book-${idx}`;
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0f1726]/80 border border-slate-700/60"
                >
                  <div className="w-10 h-14 shrink-0 rounded bg-slate-900 overflow-hidden border border-slate-700/60">
                    {hit.cover_proxy_url && !failedImgs[key] ? (
                      <img
                        src={hit.cover_proxy_url}
                        alt={hit.title}
                        className="w-full h-full object-cover"
                        onError={() => setFailedImgs((p) => ({ ...p, [key]: true }))}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">
                        <BookOpen className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{hit.title}</div>
                    <div className="text-[11px] text-amber-200/90 truncate">
                      {hit.authors.join(", ") || "Unknown author"}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                      {hit.source && <span>{hit.source}</span>}
                      {hit.pubdate && <span>· {hit.pubdate}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={addingKey !== null}
                    onClick={() => handleAddBookHit(hit, key)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs shrink-0 disabled:opacity-60"
                  >
                    {addingKey === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Add
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Movie Search Results */}
        {movieHits.length > 0 && (
          <div className="pt-2 border-t border-slate-700/60 space-y-2 max-h-80 overflow-y-auto">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              TMDB Movie Matches ({movieHits.length})
            </div>
            {movieHits.map((hit) => {
              const key = `movie-${hit.tmdb_id}`;
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0f1726]/80 border border-slate-700/60"
                >
                  <div className="w-10 h-14 shrink-0 rounded bg-slate-900 overflow-hidden border border-slate-700/60">
                    {hit.poster_proxy_url && !failedImgs[key] ? (
                      <img
                        src={hit.poster_proxy_url}
                        alt={hit.title}
                        className="w-full h-full object-cover"
                        onError={() => setFailedImgs((p) => ({ ...p, [key]: true }))}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">
                        <Film className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {hit.title}{" "}
                      {hit.release_date && (
                        <span className="text-slate-400 font-normal">({hit.release_date.slice(0, 4)})</span>
                      )}
                    </div>
                    {hit.overview && (
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{hit.overview}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={addingKey !== null}
                    onClick={() => handleAddMovieHit(hit, key)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs shrink-0 disabled:opacity-60"
                  >
                    {addingKey === key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Add
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved Wishlist Items */}
      {loading ? (
        <div className="text-xs text-slate-400">Loading wishlist...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-400 space-y-2">
          <GhoLibEmoji name="sleeping" className="w-16 h-16 mx-auto" />
          <div>Your wishlist is empty. Search above to add a book or movie!</div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#162133]/85 border border-slate-700/60 divide-y divide-slate-800/80">
          {items.map((item) => {
            const imgKey = `item-${item.id}`;
            return (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-14 rounded-lg bg-[#0f1726] border border-slate-700/70 overflow-hidden flex items-center justify-center text-slate-400 shrink-0">
                    {item.cover_proxy_url && !failedImgs[imgKey] ? (
                      <img
                        src={item.cover_proxy_url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        onError={() => setFailedImgs((p) => ({ ...p, [imgKey]: true }))}
                      />
                    ) : item.content_type === "movie" ? (
                      <Film className="w-4 h-4 text-teal-300" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-amber-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        item.status === "fulfilled" ? "line-through text-slate-500" : "text-slate-100"
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                      <span>{item.authors_or_director || (item.content_type === "movie" ? "Movie" : "Book")}</span>
                      {item.release_date && <span>· {item.release_date.slice(0, 4)}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMarkFulfilled(item)}
                    title={item.status === "fulfilled" ? "Mark pending" : "Mark acquired"}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      item.status === "fulfilled"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                        : "bg-slate-800 text-slate-300 border-slate-700 hover:border-emerald-400/50"
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    {item.status === "fulfilled" ? "Acquired" : "Pending"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="Remove from wishlist"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

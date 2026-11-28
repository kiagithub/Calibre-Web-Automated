import { Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiGet, type BookCard } from "../api";
import { BookCoverCard } from "../components/MediaCards";

export function BooksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState<BookCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"all" | "calibre" | "personal">("all");
  const [sort, setSort] = useState<"recent" | "title">("recent");
  const q = searchParams.get("q") || "";

  useEffect(() => {
    setLoading(true);
    apiGet<{ books: BookCard[] }>(`/api/v2/books?source=${source}&sort=${sort}`)
      .then((res) => setBooks(res.books))
      .finally(() => setLoading(false));
  }, [source, sort]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(term) ||
        b.authors.some((a) => a.toLowerCase().includes(term))
    );
  }, [books, q]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white">Books</h1>
          <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#1c2a40] text-slate-200 border border-slate-700/60">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setSearchParams(e.target.value ? { q: e.target.value } : {})}
              placeholder="Filter books..."
              className="h-9 pl-9 pr-3 rounded-lg bg-[#162133] border border-slate-700/70 text-xs text-slate-100 focus:outline-none focus:border-amber-400/70 w-44 sm:w-56"
            />
          </div>

          <div className="inline-flex items-center rounded-lg bg-[#162133] border border-slate-700/70 p-0.5 text-xs">
            {(["all", "calibre", "personal"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSource(s)}
                className={`inline-flex items-center justify-center h-7 px-3 rounded-md capitalize leading-none whitespace-nowrap transition-colors ${
                  source === s ? "bg-amber-400 text-slate-950 font-semibold" : "text-slate-300 hover:text-white"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "recent" | "title")}
            className="h-9 px-3 rounded-lg bg-[#162133] border border-slate-700/70 text-xs text-slate-200"
          >
            <option value="recent">Recent</option>
            <option value="title">Title A–Z</option>
          </select>

          <a
            href="/books/personal/new"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs leading-none whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" /> Add Book
          </a>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-[#162133] animate-pulse" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {filtered.map((book) => (
            <BookCoverCard key={`${book.source}-${book.id}`} book={book} />
          ))}
        </div>
      ) : (
        <div className="p-8 text-center rounded-xl bg-[#162133]/60 border border-slate-700/50 text-xs text-slate-400">
          No books match your filter.
        </div>
      )}
    </div>
  );
}

import { BookOpen, Film, Star, Tablet } from "lucide-react";
import { Link } from "react-router-dom";
import type { BookCard, MovieCard } from "../api";

export function BookCoverCard({ book }: { book: BookCard }) {
  const detailPath = `/books/${book.source}/${book.id}`;
  return (
    <Link
      to={detailPath}
      className="group flex flex-col rounded-xl bg-[#162133]/85 border border-slate-700/50 hover:border-amber-400/60 shadow-lg shadow-black/25 hover:shadow-xl hover:shadow-black/35 transition-all duration-200 overflow-hidden hover:-translate-y-1"
    >
      <div className="relative aspect-[2/3] w-full bg-[#111a29] overflow-hidden">
        {book.cover_url ? (
          <img
            src={book.cover_url}
            alt={book.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#1d2c44] to-[#121c2c] text-slate-300">
            <BookOpen className="w-9 h-9 mb-2.5 opacity-60" />
            <span className="text-xs font-semibold line-clamp-3 leading-snug">{book.title}</span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          {book.formats.slice(0, 2).map((fmt) => (
            <span
              key={fmt}
              className="inline-flex items-center justify-center px-2 py-1 rounded-md text-[10px] font-bold uppercase leading-none bg-[#0d1522]/85 text-slate-100 border border-slate-600/60"
            >
              {fmt}
            </span>
          ))}
          {(book.edition_count ?? 1) > 1 && (
            <span className="inline-flex items-center justify-center px-1.5 py-1 rounded-md text-[10px] font-bold leading-none bg-amber-400/90 text-slate-950">
              {book.edition_count}×
            </span>
          )}
          {book.on_kindle && (
            <span
              title="On Kindle"
              className="inline-flex items-center justify-center px-1.5 py-1 rounded-md text-[10px] font-bold leading-none bg-emerald-400 text-slate-950"
            >
              <Tablet className="w-3 h-3" />
            </span>
          )}
        </div>
        {book.status === "reading" && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-900/80">
            <div className="h-full bg-amber-400" style={{ width: `${Math.max(10, book.progress_pct || 0)}%` }} />
          </div>
        )}
        {book.rating !== null && (
          <span className="absolute bottom-2 right-2 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold leading-none bg-[#0d1522]/85 text-amber-300 border border-slate-700/60">
            <Star className="w-3 h-3 fill-amber-300 shrink-0" />
            {book.rating.toFixed(1)}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-slate-100 truncate group-hover:text-amber-300 transition-colors">
          {book.title}
        </h3>
        <p className="text-xs text-slate-400 truncate">
          {book.authors.length > 0 ? book.authors.join(", ") : "Unknown author"}
        </p>
      </div>
    </Link>
  );
}

export function MoviePosterCard({ movie }: { movie: MovieCard }) {
  return (
    <Link
      to={`/movies/${movie.id}`}
      className="group flex flex-col rounded-xl bg-[#162133]/85 border border-slate-700/50 hover:border-teal-400/60 shadow-lg shadow-black/25 hover:shadow-xl hover:shadow-black/35 transition-all duration-200 overflow-hidden hover:-translate-y-1"
    >
      <div className="relative aspect-[2/3] w-full bg-[#111a29] overflow-hidden">
        {movie.poster_url ? (
          <img
            src={movie.poster_url}
            alt={movie.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#1d2c44] to-[#121c2c] text-slate-300">
            <Film className="w-9 h-9 mb-2.5 opacity-60" />
            <span className="text-xs font-semibold line-clamp-3 leading-snug">{movie.title}</span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          {(movie.all_formats && movie.all_formats.length > 0 ? movie.all_formats : movie.media_format ? [movie.media_format] : [])
            .slice(0, 2)
            .map((fmt) => (
              <span
                key={fmt}
                className="inline-flex items-center justify-center px-2 py-1 rounded-md text-[10px] font-bold leading-none bg-[#0d1522]/85 text-slate-100 border border-slate-600/60"
              >
                {fmt}
              </span>
            ))}
          {(movie.edition_count ?? 1) > 1 && (
            <span className="inline-flex items-center justify-center px-1.5 py-1 rounded-md text-[10px] font-bold leading-none bg-teal-400/90 text-slate-950">
              {movie.edition_count}×
            </span>
          )}
        </div>
        {movie.status === "watching" && (
          <div className="absolute bottom-0 inset-x-0 h-1 bg-slate-900/80">
            <div className="h-full bg-teal-400" style={{ width: `${Math.max(10, movie.progress_pct || 0)}%` }} />
          </div>
        )}
        {movie.rating !== null && (
          <span className="absolute bottom-2 right-2 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold leading-none bg-[#0d1522]/85 text-amber-300 border border-slate-700/60">
            <Star className="w-3 h-3 fill-amber-300 shrink-0" />
            {movie.rating.toFixed(1)}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-slate-100 truncate group-hover:text-teal-300 transition-colors">
          {movie.title}
        </h3>
        <p className="text-xs text-slate-400 truncate">
          {[movie.release_year, movie.director].filter(Boolean).join(" · ") || "Movie"}
        </p>
      </div>
    </Link>
  );
}

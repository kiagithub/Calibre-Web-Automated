import { ArrowLeft, Clock, Edit3, ExternalLink, Film, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet } from "../api";
import { useCoverAccent } from "../hooks/useCoverAccent";

interface MovieDetail {
  id: number;
  title: string;
  tagline: string;
  overview: string;
  release_date: string;
  runtime: number | null;
  director: string;
  cast_members: string;
  genres: string;
  content_rating: string;
  media_format: string;
  location: string;
  edition: string;
  condition: string;
  notes: string;
  personal_rating: number | null;
  tmdb_rating: number | null;
  trailer_url: string;
  poster_url: string | null;
  backdrop_url: string | null;
  edit_url: string;
}

export function MovieDetailPage() {
  const { id } = useParams();
  const [movie, setMovie] = useState<MovieDetail | null>(null);

  useEffect(() => {
    if (!id) return;
    apiGet<MovieDetail>(`/api/v2/movies/${id}`).then(setMovie);
  }, [id]);

  const accent = useCoverAccent(movie?.poster_url);

  if (!movie) {
    return <div className="p-6 text-xs text-slate-400">Loading movie...</div>;
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <Link
        to="/movies"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Movies
      </Link>

      <div
        className="rounded-2xl border overflow-hidden shadow-xl shadow-black/30 transition-all duration-500"
        style={{
          backgroundColor: "#162133",
          backgroundImage: `radial-gradient(ellipse 85% 65% at 15% 20%, rgba(${accent}, 0.32), transparent 72%)`,
          borderColor: `rgba(${accent}, 0.38)`,
        }}
      >
        {movie.backdrop_url && (
          <div className="h-52 md:h-72 w-full relative overflow-hidden bg-[#101928]">
            <img src={movie.backdrop_url} alt="" className="w-full h-full object-cover opacity-75" />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(15, 23, 38, 0.1) 0%, rgba(22, 33, 51, 0.72) 72%, rgba(22, 33, 51, 1) 100%)",
              }}
            />
          </div>
        )}

        <div className={`p-5 md:p-7 flex flex-col md:flex-row gap-6 ${movie.backdrop_url ? "-mt-20 relative z-10" : ""}`}>
          <div className="w-44 md:w-52 shrink-0 mx-auto md:mx-0">
            <div className="aspect-[2/3] rounded-xl overflow-hidden bg-[#101928] border border-slate-600/70 shadow-2xl">
              {movie.poster_url ? (
                <img src={movie.poster_url} alt={movie.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <Film className="w-12 h-12" />
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-4 md:pt-8">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white leading-tight">{movie.title}</h1>
              {movie.tagline && <p className="text-sm italic text-slate-300 mt-1">{movie.tagline}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
              {movie.media_format && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-teal-400/20 text-teal-200 font-semibold leading-none border border-teal-400/35">
                  {movie.media_format}
                </span>
              )}
              {movie.release_date && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                  {movie.release_date}
                </span>
              )}
              {movie.runtime && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                  <Clock className="w-3.5 h-3.5 shrink-0" /> {movie.runtime}m
                </span>
              )}
              {movie.content_rating && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                  {movie.content_rating}
                </span>
              )}
              {(movie.personal_rating || movie.tmdb_rating) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0f1726]/80 text-amber-300 font-semibold leading-none border border-slate-700/60">
                  <Star className="w-3.5 h-3.5 fill-amber-300 shrink-0" />
                  {movie.personal_rating ? movie.personal_rating.toFixed(1) : (Number(movie.tmdb_rating) / 2).toFixed(1)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={movie.edit_url}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0f1726]/85 hover:bg-slate-800 text-slate-100 text-xs font-medium leading-none whitespace-nowrap border border-slate-600/70 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" /> Edit
              </a>
              {movie.trailer_url && (
                <a
                  href={movie.trailer_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs leading-none whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" /> Watch Trailer
                </a>
              )}
            </div>

            {movie.overview && <p className="text-sm leading-relaxed text-slate-200">{movie.overview}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-slate-700/60 text-xs text-slate-400">
              {movie.director && (
                <div>
                  <span className="text-slate-400">Director:</span>{" "}
                  <span className="text-slate-100 font-medium">{movie.director}</span>
                </div>
              )}
              {movie.genres && (
                <div>
                  <span className="text-slate-400">Genres:</span>{" "}
                  <span className="text-slate-100 font-medium">{movie.genres}</span>
                </div>
              )}
              {movie.location && (
                <div>
                  <span className="text-slate-400">Shelf / Location:</span>{" "}
                  <span className="text-slate-100 font-medium">{movie.location}</span>
                </div>
              )}
              {movie.edition && (
                <div>
                  <span className="text-slate-400">Edition:</span>{" "}
                  <span className="text-slate-100 font-medium">{movie.edition}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

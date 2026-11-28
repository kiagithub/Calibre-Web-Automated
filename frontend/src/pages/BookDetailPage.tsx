import { ArrowLeft, BookOpen, Download, Edit3, Send, Star, Tablet } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiGet, apiPost } from "../api";
import { useCoverAccent } from "../hooks/useCoverAccent";

interface BookDetail {
  id: number;
  source: "calibre" | "personal";
  title: string;
  authors: string[];
  description: string;
  publisher: string;
  pubdate: string;
  tags: string[];
  series: string;
  series_index?: number | string | null;
  rating: number | null;
  cover_url: string | null;
  edit_url: string;
  formats?: {
    format: string;
    size_display: string;
    download_url: string;
    read_url: string | null;
  }[];
  identifiers?: { type: string; val: string }[];
  location?: string;
  notes?: string;
}

export function BookDetailPage({
  kindleConnected,
  onJobQueued,
}: {
  kindleConnected: boolean;
  onJobQueued: () => void;
}) {
  const { source, id } = useParams();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [sendFmt, setSendFmt] = useState("azw3");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!source || !id) return;
    apiGet<BookDetail>(`/api/v2/books/${source}/${id}`).then(setBook);
  }, [source, id]);

  const accent = useCoverAccent(book?.cover_url);

  const handleSendToKindle = async () => {
    if (!book || book.source !== "calibre") return;
    setStatusMsg("Queuing send to Kindle...");
    try {
      await apiPost(`/api/v2/kindle/send/${book.id}`, { format: sendFmt });
      setStatusMsg(`Queued ${sendFmt.toUpperCase()} transfer to Kindle.`);
      onJobQueued();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Send failed");
    }
  };

  if (!book) {
    return <div className="p-6 text-xs text-slate-400">Loading book...</div>;
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <Link
        to="/books"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Books
      </Link>

      <div
        className="rounded-2xl border p-5 md:p-7 flex flex-col md:flex-row gap-6 shadow-xl shadow-black/30 transition-all duration-500"
        style={{
          backgroundColor: "#162133",
          backgroundImage: `radial-gradient(ellipse 85% 75% at 15% 15%, rgba(${accent}, 0.34), transparent 70%)`,
          borderColor: `rgba(${accent}, 0.38)`,
        }}
      >
        <div className="w-44 md:w-56 shrink-0 mx-auto md:mx-0">
          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-[#101928] border border-slate-600/60 shadow-2xl">
            {book.cover_url ? (
              <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500">
                <BookOpen className="w-12 h-12" />
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white leading-tight">{book.title}</h1>
            <p className="text-sm font-medium text-amber-300 mt-1">
              {book.authors.length > 0 ? book.authors.join(", ") : "Unknown author"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
            {book.rating !== null && (
              <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md bg-[#0f1726]/80 text-amber-300 font-semibold leading-none border border-slate-700/60">
                <Star className="w-3.5 h-3.5 fill-amber-300 shrink-0" /> {book.rating.toFixed(1)}
              </span>
            )}
            {book.pubdate && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                {book.pubdate}
              </span>
            )}
            {book.publisher && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                {book.publisher}
              </span>
            )}
            {book.series && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0f1726]/80 leading-none border border-slate-700/60">
                {book.series}
                {book.series_index ? ` #${book.series_index}` : ""}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {book.formats?.map((f) => (
              <div key={f.format} className="inline-flex items-center gap-2">
                {f.read_url && (
                  <a
                    href={f.read_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs leading-none whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" /> Read {f.format}
                  </a>
                )}
                <a
                  href={f.download_url}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0f1726]/85 hover:bg-slate-800 text-slate-100 text-xs font-medium leading-none whitespace-nowrap border border-slate-600/70 shrink-0"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" /> {f.format} ({f.size_display})
                </a>
              </div>
            ))}

            {book.source === "calibre" && kindleConnected && (
              <div className="inline-flex items-center gap-1.5">
                <select
                  value={sendFmt}
                  onChange={(e) => setSendFmt(e.target.value)}
                  className="h-9 px-2.5 rounded-lg bg-[#0f1726] border border-slate-600/70 text-xs text-slate-200"
                >
                  <option value="azw3">AZW3</option>
                  <option value="mobi">MOBI</option>
                  <option value="pdf">PDF</option>
                  <option value="original">Original</option>
                </select>
                <button
                  type="button"
                  onClick={handleSendToKindle}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-xs leading-none whitespace-nowrap shrink-0"
                >
                  <Tablet className="w-3.5 h-3.5 shrink-0" /> Send to Kindle
                </button>
              </div>
            )}

            <a
              href={book.edit_url}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0f1726]/85 hover:bg-slate-800 text-slate-200 text-xs font-medium leading-none whitespace-nowrap border border-slate-600/70 shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" /> Edit
            </a>
          </div>

          {statusMsg && (
            <div className="text-xs text-emerald-300 inline-flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 shrink-0" /> {statusMsg}
            </div>
          )}

          {book.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {book.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] leading-none bg-[#0f1726]/75 text-slate-200 border border-slate-700/70"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {book.description && (
            <div
              className="text-sm leading-relaxed text-slate-200 pt-3 border-t border-slate-700/60 prose prose-invert prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: book.description }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

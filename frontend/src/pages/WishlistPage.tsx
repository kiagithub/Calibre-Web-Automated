import { Bookmark, BookOpen, Check, Film, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPut } from "../api";
import { GhoLibEmoji } from "../components/GhoLibMascot";

interface WishlistItem {
  id: number;
  title: string;
  authors_or_director: string;
  content_type: string;
  status: string;
  notes: string;
  created_at: string;
}

export function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("");
  const [contentType, setContentType] = useState<"book" | "movie">("book");
  const [notes, setNotes] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    apiGet<{ items: WishlistItem[] }>("/api/v2/wishlist")
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await apiPost("/api/v2/wishlist", {
      title: title.trim(),
      authors_or_director: creator.trim(),
      content_type: contentType,
      notes: notes.trim(),
    });
    setTitle("");
    setCreator("");
    setNotes("");
    load();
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
        <p className="text-xs text-slate-400 mt-0.5">Track books and movies you want to buy or add next.</p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-[#162133]/90 border border-slate-700/60 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs"
      >
        <select
          value={contentType}
          onChange={(e) => setContentType(e.target.value as "book" | "movie")}
          className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-[#0f1726] border border-slate-700 text-slate-200"
        >
          <option value="book">Book</option>
          <option value="movie">Movie</option>
        </select>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title..."
          className="sm:col-span-4 h-9 px-3 rounded-lg bg-[#0f1726] border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
        />
        <input
          type="text"
          value={creator}
          onChange={(e) => setCreator(e.target.value)}
          placeholder="Author / Director"
          className="sm:col-span-3 h-9 px-3 rounded-lg bg-[#0f1726] border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
        />
        <button
          type="submit"
          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold leading-none whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" /> Add to Wishlist
        </button>
      </form>

      {loading ? (
        <div className="text-xs text-slate-400">Loading wishlist...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-400 space-y-2">
          <GhoLibEmoji name="sleeping" className="w-16 h-16 mx-auto" />
          <div>Your wishlist is empty. Add a book or movie above!</div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#162133]/85 border border-slate-700/60 divide-y divide-slate-800/80">
          {items.map((item) => (
            <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#0f1726] border border-slate-700/70 flex items-center justify-center text-slate-400 shrink-0">
                  {item.content_type === "movie" ? <Film className="w-4 h-4 text-teal-300" /> : <BookOpen className="w-4 h-4 text-amber-300" />}
                </div>
                <div className="min-w-0">
                  <div className={`text-sm font-medium truncate ${item.status === "fulfilled" ? "line-through text-slate-500" : "text-slate-100"}`}>
                    {item.title}
                  </div>
                  {item.authors_or_director && (
                    <div className="text-xs text-slate-400 truncate">{item.authors_or_director}</div>
                  )}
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
          ))}
        </div>
      )}
    </div>
  );
}

import { Bookmark, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { apiGet } from "../api";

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

  useEffect(() => {
    apiGet<{ items: WishlistItem[] }>("/api/v2/wishlist")
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-white flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-amber-400" /> Wishlist
        </h1>
        <a
          href="/wishlist/"
          className="h-8 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5 border border-slate-700"
        >
          Manage Requests <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {loading ? (
        <div className="text-xs text-slate-400">Loading wishlist...</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center rounded-lg bg-slate-900/50 border border-slate-800/80 text-xs text-slate-400">
          Your wishlist is empty.
        </div>
      ) : (
        <div className="rounded-lg bg-slate-900/70 border border-slate-800/80 divide-y divide-slate-800/70">
          {items.map((item) => (
            <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-100 truncate">{item.title}</div>
                {item.authors_or_director && (
                  <div className="text-slate-400 truncate">{item.authors_or_director}</div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 capitalize">
                  {item.content_type}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 capitalize">
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

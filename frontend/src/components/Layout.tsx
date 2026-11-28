import {
  BookOpen,
  Bookmark,
  Film,
  Home,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Tablet,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import type { KindleJob, MeResponse } from "../api";

interface LayoutProps {
  me: MeResponse | null;
  kindleConnected: boolean;
  kindleName: string;
  activeJobs: KindleJob[];
}

export function Layout({ me, kindleConnected, kindleName, activeJobs }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/books?q=${encodeURIComponent(q)}` : "/books");
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium leading-none transition-colors ${
      isActive
        ? "bg-amber-400/15 text-amber-300 border border-amber-400/30"
        : "text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent"
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111b2b]/95 border-r border-slate-700/50 w-56 select-none">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-700/50">
        <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-base tracking-tight text-white">
          <span
            title="GhoLib sticker placeholder"
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400/25 via-teal-400/25 to-indigo-400/30 border border-amber-300/40 inline-flex items-center justify-center text-lg leading-none shrink-0 shadow-sm"
          >
            👻
          </span>
          <span className="truncate">GhoLib</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <NavLink to="/" end className={navLinkClass} onClick={() => setSidebarOpen(false)}>
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate">Home</span>
          </span>
        </NavLink>
        <NavLink to="/books" className={navLinkClass} onClick={() => setSidebarOpen(false)}>
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">Books</span>
          </span>
          {me && <span className="text-xs text-slate-400 tabular-nums shrink-0">{me.counts.books}</span>}
        </NavLink>
        <NavLink to="/movies" className={navLinkClass} onClick={() => setSidebarOpen(false)}>
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <Film className="w-4 h-4 shrink-0" />
            <span className="truncate">Movies</span>
          </span>
          {me && <span className="text-xs text-slate-400 tabular-nums shrink-0">{me.counts.movies}</span>}
        </NavLink>
        <NavLink to="/kindle" className={navLinkClass} onClick={() => setSidebarOpen(false)}>
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <Tablet className="w-4 h-4 shrink-0" />
            <span className="truncate">Kindle USB</span>
          </span>
          {kindleConnected && (
            <span
              title={`${kindleName} connected`}
              className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[10px] font-bold leading-none bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shrink-0"
            >
              USB
            </span>
          )}
        </NavLink>
        <NavLink to="/wishlist" className={navLinkClass} onClick={() => setSidebarOpen(false)}>
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <Bookmark className="w-4 h-4 shrink-0" />
            <span className="truncate">Wishlist</span>
          </span>
          {me && me.counts.wishlist_open > 0 && (
            <span className="text-xs text-amber-300 tabular-nums shrink-0">{me.counts.wishlist_open}</span>
          )}
        </NavLink>

        <div className="pt-3 mt-3 border-t border-slate-700/50 space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Quick Actions
          </div>
          <a
            href="/books/personal/new"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400 shrink-0" /> Add Book
          </a>
          <a
            href="/movies/new"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800/60 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5 text-teal-400 shrink-0" /> Add Movie
          </a>
        </div>
      </nav>

      <div className="p-3 border-t border-slate-700/50 space-y-1 text-xs">
        {me?.user.is_admin && (
          <a
            href="/admin/view"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" /> Admin Settings
          </a>
        )}
        <a
          href="/?classic=1"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
        >
          Classic UI
        </a>
        <a
          href="/logout"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800/60"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Sign Out ({me?.user.name || "User"})</span>
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 px-4 md:px-6 bg-[#111b2b]/90 border-b border-slate-700/50 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 hover:bg-slate-800 shrink-0"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search books... (press /)"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#162133] border border-slate-700/70 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400/70"
            />
          </form>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            {activeJobs.length > 0 && (
              <Link
                to="/kindle"
                className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium leading-none whitespace-nowrap bg-amber-400/15 text-amber-300 border border-amber-400/35"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                {activeJobs.length} Kindle {activeJobs.length === 1 ? "job" : "jobs"}
              </Link>
            )}
            {kindleConnected && (
              <Link
                to="/kindle"
                className="hidden sm:inline-flex items-center justify-center gap-2 h-8 px-3 rounded-full text-xs font-medium leading-none whitespace-nowrap bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                {kindleName}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 md:p-6 max-w-[1520px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

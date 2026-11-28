import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { apiGet, setCsrfToken, type KindleJob, type MeResponse } from "./api";
import { Layout } from "./components/Layout";
import { BookDetailPage } from "./pages/BookDetailPage";
import { BooksPage } from "./pages/BooksPage";
import { HomePage } from "./pages/HomePage";
import { KindlePage } from "./pages/KindlePage";
import { MovieDetailPage } from "./pages/MovieDetailPage";
import { MoviesPage } from "./pages/MoviesPage";
import { WishlistPage } from "./pages/WishlistPage";

export function App() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [kindleConnected, setKindleConnected] = useState(false);
  const [kindleName, setKindleName] = useState("Kindle");
  const [activeJobs, setActiveJobs] = useState<KindleJob[]>([]);

  const refreshMe = useCallback(() => {
    apiGet<MeResponse>("/api/v2/me")
      .then((data) => {
        setCsrfToken(data.csrf_token);
        setMe(data);
      })
      .catch(() => {});
  }, []);

  const refreshStatus = useCallback(() => {
    apiGet<{ connected: boolean; device?: { name?: string } }>("/kindle/api/status")
      .then((res) => {
        setKindleConnected(Boolean(res.connected));
        if (res.device?.name) setKindleName(res.device.name);
      })
      .catch(() => {});

    apiGet<{ jobs: KindleJob[] }>("/api/v2/kindle/jobs")
      .then((res) => {
        const running = (res.jobs || []).filter((j) => j.status === "queued" || j.status === "running");
        setActiveJobs(running);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshMe();
    refreshStatus();
    const timer = window.setInterval(refreshStatus, 10000);
    return () => window.clearInterval(timer);
  }, [refreshMe, refreshStatus]);

  return (
    <BrowserRouter basename="/app">
      <Routes>
        <Route
          element={
            <Layout
              me={me}
              kindleConnected={kindleConnected}
              kindleName={kindleName}
              activeJobs={activeJobs}
            />
          }
        >
          <Route index element={<HomePage me={me} kindleConnected={kindleConnected} />} />
          <Route path="books" element={<BooksPage />} />
          <Route
            path="books/:source/:id"
            element={<BookDetailPage kindleConnected={kindleConnected} onJobQueued={refreshStatus} />}
          />
          <Route path="movies" element={<MoviesPage />} />
          <Route path="movies/:id" element={<MovieDetailPage />} />
          <Route
            path="kindle"
            element={
              <KindlePage
                onJobsUpdated={() => {
                  refreshStatus();
                  refreshMe();
                }}
              />
            }
          />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

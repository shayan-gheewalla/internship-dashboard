import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

const PAGE_SIZE = 50;

export default function Feeds() {
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [sources, setSources] = useState([]);
  const [season, setSeason] = useState("");
  const [seasons, setSeasons] = useState([]);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [trackedIds, setTrackedIds] = useState(new Set());

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    });
    if (q) params.set("q", q);
    if (source) params.set("source", source);
    if (season) params.set("season", season);
    const data = await api(`/api/feeds?${params}`);
    setListings(data.listings);
    setTotal(data.total);
  }, [q, source, season, page]);

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, [load]);

  useEffect(() => {
    api("/api/feeds/sources").then((d) => setSources(d.sources)).catch(() => {});
    api("/api/feeds/seasons").then((d) => setSeasons(d.seasons)).catch(() => {});
  }, []);

  async function refresh() {
    setBusy(true);
    setMessage("Refreshing feeds…");
    try {
      const { results } = await api("/api/feeds/refresh", { method: "POST" });
      const summary = results
        .map((r) => (r.error ? `${r.source}: ${r.error}` : `${r.source}: ${r.count} listings`))
        .join(" · ");
      setMessage(summary);
      await load();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function track(listing) {
    try {
      await api(`/api/feeds/${encodeURIComponent(listing.id)}/track`, { method: "POST" });
      setTrackedIds((prev) => new Set(prev).add(listing.id));
      setMessage(`Added ${listing.company} — ${listing.title} to your pipeline`);
    } catch (e) {
      setMessage(e.message);
    }
  }

  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <div>
      <div className="page-head">
        <h1>Job Feeds</h1>
        <button className="btn" onClick={refresh} disabled={busy}>
          {busy ? "Refreshing…" : "Refresh feeds"}
        </button>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search company, role, or location…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
        />
        <select
          value={season}
          onChange={(e) => {
            setSeason(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All seasons</option>
          {seasons.map((s) => (
            <option key={s.term} value={s.term}>
              {s.term} ({s.count})
            </option>
          ))}
        </select>
        <select
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All sources</option>
          {sources.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <span className="muted">{total} listings</span>
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Role</th>
              <th>Location</th>
              <th>Season</th>
              <th>Posted</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.company}</strong></td>
                <td>
                  {l.url ? (
                    <a href={l.url} target="_blank" rel="noreferrer">{l.title}</a>
                  ) : (
                    l.title
                  )}
                </td>
                <td className="muted">{l.locations}</td>
                <td className="muted">{l.season}</td>
                <td className="muted">
                  {l.posted_at ? new Date(l.posted_at).toLocaleDateString() : "—"}
                </td>
                <td>
                  <button
                    className="btn small"
                    disabled={trackedIds.has(l.id)}
                    onClick={() => track(l)}
                  >
                    {trackedIds.has(l.id) ? "Tracked" : "+ Track"}
                  </button>
                </td>
              </tr>
            ))}
            {listings.length === 0 && (
              <tr>
                <td colSpan={6} className="muted center">
                  No listings yet — hit “Refresh feeds” to pull the latest.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="pager">
          <button className="btn small" disabled={page === 0} onClick={() => setPage(page - 1)}>
            ← Prev
          </button>
          <span className="muted">
            Page {page + 1} of {pages}
          </span>
          <button
            className="btn small"
            disabled={page >= pages - 1}
            onClick={() => setPage(page + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { STATUS_LABELS } from "../constants.js";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/stats").then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!stats) return <div className="muted">Loading…</div>;

  const s = stats.applicationsByStatus || {};
  const totalApps = Object.values(s).reduce((a, b) => a + b, 0);
  const activeApps = totalApps - (s.rejected || 0) - (s.offer || 0);

  return (
    <div>
      <h1>Dashboard</h1>
      <div className="stat-grid">
        <Link to="/feeds" className="stat card">
          <div className="stat-value">{stats.activeListings}</div>
          <div className="stat-label">Active listings in feeds</div>
        </Link>
        <Link to="/pipeline" className="stat card">
          <div className="stat-value">{activeApps}</div>
          <div className="stat-label">Applications in flight</div>
        </Link>
        <Link to="/pipeline" className="stat card">
          <div className="stat-value">{s.offer || 0}</div>
          <div className="stat-label">Offers</div>
        </Link>
        <Link to="/reviews" className="stat card">
          <div className="stat-value">{stats.reviewsDue}</div>
          <div className="stat-label">Reviews due today</div>
        </Link>
      </div>

      <div className="two-col">
        <section className="card">
          <h2>Pipeline breakdown</h2>
          {totalApps === 0 ? (
            <p className="muted">
              Nothing tracked yet — browse the <Link to="/feeds">job feeds</Link> and add
              listings to your pipeline.
            </p>
          ) : (
            <ul className="breakdown">
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <li key={key}>
                  <span className={`badge status-${key}`}>{label}</span>
                  <span className="count">{s[key] || 0}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Recent activity</h2>
          {stats.recentApplications.length === 0 ? (
            <p className="muted">No applications yet.</p>
          ) : (
            <ul className="recent">
              {stats.recentApplications.map((a) => (
                <li key={a.id}>
                  <div>
                    <strong>{a.company}</strong> — {a.role}
                  </div>
                  <span className={`badge status-${a.status}`}>{STATUS_LABELS[a.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

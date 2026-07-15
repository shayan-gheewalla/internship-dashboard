import { Routes, Route, NavLink, Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Feeds from "./pages/Feeds.jsx";
import Pipeline from "./pages/Pipeline.jsx";
import Reviews from "./pages/Reviews.jsx";

export default function App() {
  const { user, loading, logout } = useAuth();

  if (loading) return <div className="center-screen">Loading…</div>;
  if (!user) return <Login />;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          Intern<span>Hub</span>
        </div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/feeds">Job Feeds</NavLink>
          <NavLink to="/pipeline">Pipeline</NavLink>
          <NavLink to="/reviews">Review</NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-email" title={user.email}>{user.name || user.email}</div>
          <button className="btn ghost" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/feeds" element={<Feeds />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

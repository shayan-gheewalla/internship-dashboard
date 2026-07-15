import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { STATUS_LABELS, STATUS_ORDER } from "../constants.js";

const EMPTY = { company: "", role: "", status: "saved", link: "", location: "", notes: "", applied_date: "" };

export default function Pipeline() {
  const [apps, setApps] = useState([]);
  const [editing, setEditing] = useState(null); // null | "new" | app object
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    return api("/api/applications").then((d) => setApps(d.applications));
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  function openNew() {
    setForm(EMPTY);
    setEditing("new");
  }

  function openEdit(app) {
    setForm({
      company: app.company,
      role: app.role,
      status: app.status,
      link: app.link,
      location: app.location,
      notes: app.notes,
      applied_date: app.applied_date ? app.applied_date.slice(0, 10) : "",
    });
    setEditing(app);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    const body = { ...form, applied_date: form.applied_date || null };
    try {
      if (editing === "new") {
        await api("/api/applications", { method: "POST", body });
      } else {
        await api(`/api/applications/${editing.id}`, { method: "PUT", body });
      }
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function move(app, dir) {
    const idx = STATUS_ORDER.indexOf(app.status);
    const next = STATUS_ORDER[idx + dir];
    if (!next) return;
    try {
      await api(`/api/applications/${app.id}`, { method: "PUT", body: { status: next } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(app) {
    if (!window.confirm(`Delete ${app.company} — ${app.role}?`)) return;
    try {
      await api(`/api/applications/${app.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Interview Pipeline</h1>
        <button className="btn primary" onClick={openNew}>+ Add application</button>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="board">
        {STATUS_ORDER.map((status) => {
          const col = apps.filter((a) => a.status === status);
          return (
            <div className="column" key={status}>
              <div className={`column-head status-${status}`}>
                {STATUS_LABELS[status]} <span className="count">{col.length}</span>
              </div>
              {col.map((app) => (
                <div className="card app-card" key={app.id}>
                  <div className="app-title">
                    <strong>{app.company}</strong>
                    <div className="muted small-text">{app.role}</div>
                  </div>
                  {app.location && <div className="muted small-text">{app.location}</div>}
                  <div className="app-actions">
                    <button className="btn tiny" title="Move back" onClick={() => move(app, -1)} disabled={status === STATUS_ORDER[0]}>←</button>
                    <button className="btn tiny" title="Move forward" onClick={() => move(app, 1)} disabled={status === STATUS_ORDER.at(-1)}>→</button>
                    <button className="btn tiny" onClick={() => openEdit(app)}>Edit</button>
                    <button className="btn tiny danger" onClick={() => remove(app)}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {editing !== null && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <form className="card modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <h2>{editing === "new" ? "Add application" : "Edit application"}</h2>
            <label>
              Company
              <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </label>
            <label>
              Role
              <input required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            </label>
            <div className="row">
              <label>
                Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                  ))}
                </select>
              </label>
              <label>
                Applied date
                <input type="date" value={form.applied_date} onChange={(e) => setForm({ ...form, applied_date: e.target.value })} />
              </label>
            </div>
            <label>
              Link
              <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://…" />
            </label>
            <label>
              Location
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </label>
            <label>
              Notes
              <textarea rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            {error && <div className="error">{error}</div>}
            <div className="row end">
              <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

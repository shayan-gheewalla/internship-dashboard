import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { REVIEW_CATEGORIES } from "../constants.js";

const GRADES = [
  { q: 0, label: "Blackout", hint: "No recall at all" },
  { q: 2, label: "Wrong", hint: "Incorrect, but it felt close" },
  { q: 3, label: "Hard", hint: "Correct with serious effort" },
  { q: 4, label: "Good", hint: "Correct after some hesitation" },
  { q: 5, label: "Easy", hint: "Instant recall" },
];

const EMPTY = { title: "", category: "general", url: "", notes: "" };

export default function Reviews() {
  const [items, setItems] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(new Set());

  const load = useCallback(() => {
    const qs = showAll ? "" : "?due=true";
    return api(`/api/reviews${qs}`).then((d) => setItems(d.items));
  }, [showAll]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  async function add(e) {
    e.preventDefault();
    try {
      await api("/api/reviews", { method: "POST", body: form });
      setForm(EMPTY);
      setAdding(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function grade(item, quality) {
    try {
      const { item: updated } = await api(`/api/reviews/${item.id}/grade`, {
        method: "POST",
        body: { quality },
      });
      setError("");
      setRevealed((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      await load();
      return updated;
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await api(`/api/reviews/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleReveal(id) {
    setRevealed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <div>
      <div className="page-head">
        <h1>Spaced Repetition</h1>
        <div className="row">
          <button className="btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show due only" : "Show all items"}
          </button>
          <button className="btn primary" onClick={() => setAdding(true)}>+ Add item</button>
        </div>
      </div>
      <p className="muted">
        Grade your recall honestly — the SM-2 algorithm schedules the next review based on it.
      </p>

      {error && <div className="error">{error}</div>}

      {items.length === 0 && (
        <div className="card empty-state">
          {showAll
            ? "No review items yet. Add LeetCode problems, system-design topics, or behavioral stories to drill."
            : "Nothing due today 🎉 — toggle “Show all items” to see everything scheduled."}
        </div>
      )}

      <div className="review-list">
        {items.map((item) => (
          <div className="card review-card" key={item.id}>
            <div className="review-head">
              <div>
                <strong>
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                  ) : (
                    item.title
                  )}
                </strong>
                <span className="badge category">{item.category}</span>
              </div>
              <div className="muted small-text">
                due {item.due_date?.slice(0, 10)} · interval {item.interval_days}d · EF{" "}
                {Number(item.ease_factor).toFixed(2)}
                <button className="btn tiny danger" onClick={() => remove(item)} style={{ marginLeft: 8 }}>✕</button>
              </div>
            </div>

            {item.notes && (
              <div className="review-notes">
                {revealed.has(item.id) ? (
                  <pre>{item.notes}</pre>
                ) : (
                  <button className="btn small ghost" onClick={() => toggleReveal(item.id)}>
                    Show notes / solution
                  </button>
                )}
              </div>
            )}

            <div className="grade-row">
              {GRADES.map((g) => (
                <button
                  key={g.q}
                  className={`btn small grade grade-${g.q}`}
                  title={g.hint}
                  onClick={() => grade(item, g.q)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <div className="modal-backdrop" onClick={() => setAdding(false)}>
          <form className="card modal" onClick={(e) => e.stopPropagation()} onSubmit={add}>
            <h2>Add review item</h2>
            <label>
              Title
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. LC 200 — Number of Islands"
              />
            </label>
            <div className="row">
              <label>
                Category
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {REVIEW_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                URL
                <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
              </label>
            </div>
            <label>
              Notes / solution sketch
              <textarea rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            <div className="row end">
              <button type="button" className="btn ghost" onClick={() => setAdding(false)}>Cancel</button>
              <button className="btn primary">Add</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

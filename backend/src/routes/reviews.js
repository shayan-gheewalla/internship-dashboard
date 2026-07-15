import { Router } from "express";
import { pool } from "../db.js";
import { sm2, nextDueDate } from "../services/sm2.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const params = [req.user.id];
    let sql = "SELECT * FROM review_items WHERE user_id = $1";
    if (req.query.due === "true") sql += " AND due_date <= CURRENT_DATE";
    if (req.query.category) {
      params.push(req.query.category);
      sql += ` AND category = $${params.length}`;
    }
    sql += " ORDER BY due_date ASC, id ASC";
    const { rows } = await pool.query(sql, params);
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.title || !String(b.title).trim()) {
      return res.status(400).json({ error: "title is required" });
    }
    const { rows } = await pool.query(
      `INSERT INTO review_items (user_id, title, category, url, notes)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user.id, String(b.title).trim(), b.category || "general", b.url || "", b.notes || ""]
    );
    res.status(201).json({ item: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const b = req.body || {};
    const { rows: existing } = await pool.query(
      "SELECT * FROM review_items WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ error: "Item not found" });
    const cur = existing[0];
    const { rows } = await pool.query(
      `UPDATE review_items SET title = $3, category = $4, url = $5, notes = $6
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [
        req.params.id,
        req.user.id,
        b.title !== undefined ? String(b.title).trim() : cur.title,
        b.category !== undefined ? b.category : cur.category,
        b.url !== undefined ? b.url : cur.url,
        b.notes !== undefined ? b.notes : cur.notes,
      ]
    );
    res.json({ item: rows[0] });
  } catch (err) {
    next(err);
  }
});

// Grade a recall attempt (quality 0-5) and reschedule via SM-2.
router.post("/:id/grade", async (req, res, next) => {
  try {
    const quality = Number(req.body?.quality);
    if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
      return res.status(400).json({ error: "quality must be an integer 0-5" });
    }
    const { rows: existing } = await pool.query(
      "SELECT * FROM review_items WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ error: "Item not found" });

    const next_ = sm2(existing[0], quality);
    const due = nextDueDate(next_.interval_days);
    const { rows } = await pool.query(
      `UPDATE review_items SET
         ease_factor = $3, interval_days = $4, repetitions = $5,
         due_date = $6, last_reviewed = now()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [req.params.id, req.user.id, next_.ease_factor, next_.interval_days, next_.repetitions, due]
    );
    res.json({ item: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      "DELETE FROM review_items WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ error: "Item not found" });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;

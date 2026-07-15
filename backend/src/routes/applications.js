import { Router } from "express";
import { pool } from "../db.js";

export const STATUSES = ["saved", "applied", "oa", "phone", "onsite", "offer", "rejected"];

const router = Router();

function validate(body, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.company !== undefined) {
    if (!body.company || !String(body.company).trim()) errors.push("company is required");
  }
  if (!partial || body.role !== undefined) {
    if (!body.role || !String(body.role).trim()) errors.push("role is required");
  }
  if (body.status !== undefined && !STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${STATUSES.join(", ")}`);
  }
  return errors;
}

router.get("/", async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const params = [req.user.id];
    let sql = "SELECT * FROM applications WHERE user_id = $1";
    if (status && STATUSES.includes(status)) {
      params.push(status);
      sql += ` AND status = $${params.length}`;
    }
    if (q) {
      params.push(`%${q}%`);
      sql += ` AND (company ILIKE $${params.length} OR role ILIKE $${params.length})`;
    }
    sql += " ORDER BY updated_at DESC";
    const { rows } = await pool.query(sql, params);
    res.json({ applications: rows });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const b = req.body || {};
    const errors = validate(b);
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });
    const status = b.status || "saved";
    const history = [{ status, at: new Date().toISOString() }];
    const { rows } = await pool.query(
      `INSERT INTO applications
         (user_id, company, role, status, link, location, notes, listing_id, applied_date, stage_history)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        req.user.id,
        String(b.company).trim(),
        String(b.role).trim(),
        status,
        b.link || "",
        b.location || "",
        b.notes || "",
        b.listing_id || null,
        b.applied_date || null,
        JSON.stringify(history),
      ]
    );
    res.status(201).json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const b = req.body || {};
    const errors = validate(b, { partial: true });
    if (errors.length) return res.status(400).json({ error: errors.join("; ") });

    const { rows: existing } = await pool.query(
      "SELECT * FROM applications WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (!existing.length) return res.status(404).json({ error: "Application not found" });
    const cur = existing[0];

    let history = cur.stage_history || [];
    if (b.status && b.status !== cur.status) {
      history = [...history, { status: b.status, at: new Date().toISOString() }];
    }

    const { rows } = await pool.query(
      `UPDATE applications SET
         company = $3, role = $4, status = $5, link = $6, location = $7,
         notes = $8, applied_date = $9, stage_history = $10, updated_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [
        req.params.id,
        req.user.id,
        b.company !== undefined ? String(b.company).trim() : cur.company,
        b.role !== undefined ? String(b.role).trim() : cur.role,
        b.status || cur.status,
        b.link !== undefined ? b.link : cur.link,
        b.location !== undefined ? b.location : cur.location,
        b.notes !== undefined ? b.notes : cur.notes,
        b.applied_date !== undefined ? b.applied_date || null : cur.applied_date,
        JSON.stringify(history),
      ]
    );
    res.json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      "DELETE FROM applications WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ error: "Application not found" });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;

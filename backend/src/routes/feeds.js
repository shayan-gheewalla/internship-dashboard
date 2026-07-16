import { Router } from "express";
import { pool } from "../db.js";
import { refreshFeeds, listSources } from "../services/feedAggregator.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const { q, source, season, active } = req.query;
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const params = [];
    const where = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(company ILIKE $${params.length} OR title ILIKE $${params.length} OR locations ILIKE $${params.length})`);
    }
    if (source) {
      params.push(source);
      where.push(`source = $${params.length}`);
    }
    if (season) {
      // season is stored as a comma-joined list (e.g. "Winter 2027, Summer 2027"),
      // so match the chosen term as a whole item within that list.
      params.push(season);
      where.push(
        `(season = $${params.length}
          OR season ILIKE '%, ' || $${params.length} || ', %'
          OR season ILIKE $${params.length} || ', %'
          OR season ILIKE '%, ' || $${params.length})`
      );
    }
    if (active !== "all") where.push("active = true");
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const countQ = pool.query(`SELECT count(*)::int AS total FROM feed_listings ${whereSql}`, params);
    const rowsQ = pool.query(
      `SELECT * FROM feed_listings ${whereSql}
       ORDER BY posted_at DESC NULLS LAST, company ASC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const [{ rows: countRows }, { rows }] = await Promise.all([countQ, rowsQ]);
    res.json({ total: countRows[0].total, listings: rows, limit, offset });
  } catch (err) {
    next(err);
  }
});

router.get("/sources", async (req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT * FROM feed_meta ORDER BY source");
    const meta = Object.fromEntries(rows.map((r) => [r.source, r]));
    res.json({ sources: listSources().map((s) => ({ ...s, meta: meta[s.key] || null })) });
  } catch (err) {
    next(err);
  }
});

// Distinct season terms, parsed out of the comma-joined season field,
// so combos like "Winter 2027, Summer 2027" contribute each term separately.
router.get("/seasons", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT term, count(*)::int AS count
         FROM (
           SELECT btrim(unnest(string_to_array(season, ','))) AS term
             FROM feed_listings
            WHERE active = true AND season <> ''
         ) t
        WHERE term <> ''
        GROUP BY term
        ORDER BY count DESC, term ASC`
    );
    res.json({ seasons: rows });
  } catch (err) {
    next(err);
  }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const results = await refreshFeeds({ force: true });
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

// Copy a feed listing into the user's interview pipeline.
router.post("/:id/track", async (req, res, next) => {
  try {
    const { rows: listings } = await pool.query(
      "SELECT * FROM feed_listings WHERE id = $1",
      [req.params.id]
    );
    if (!listings.length) return res.status(404).json({ error: "Listing not found" });
    const l = listings[0];

    const { rows: dupes } = await pool.query(
      "SELECT id FROM applications WHERE user_id = $1 AND listing_id = $2",
      [req.user.id, l.id]
    );
    if (dupes.length) return res.status(409).json({ error: "Already in your pipeline" });

    const history = [{ status: "saved", at: new Date().toISOString() }];
    const { rows } = await pool.query(
      `INSERT INTO applications
         (user_id, company, role, status, link, location, listing_id, stage_history)
       VALUES ($1,$2,$3,'saved',$4,$5,$6,$7) RETURNING *`,
      [req.user.id, l.company, l.title, l.url, l.locations, l.id, JSON.stringify(history)]
    );
    res.status(201).json({ application: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;

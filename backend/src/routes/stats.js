import { Router } from "express";
import { pool } from "../db.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const uid = [req.user.id];
    const [byStatus, reviewsDue, reviewsTotal, listings, recent] = await Promise.all([
      pool.query(
        "SELECT status, count(*)::int AS count FROM applications WHERE user_id = $1 GROUP BY status",
        uid
      ),
      pool.query(
        "SELECT count(*)::int AS count FROM review_items WHERE user_id = $1 AND due_date <= CURRENT_DATE",
        uid
      ),
      pool.query("SELECT count(*)::int AS count FROM review_items WHERE user_id = $1", uid),
      pool.query(
        `SELECT count(DISTINCT lower(btrim(company)) || '|' || lower(btrim(title)))::int AS count
           FROM feed_listings WHERE active = true`
      ),
      pool.query(
        `SELECT id, company, role, status, updated_at FROM applications
         WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 5`,
        uid
      ),
    ]);
    res.json({
      applicationsByStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.count])),
      reviewsDue: reviewsDue.rows[0].count,
      reviewsTotal: reviewsTotal.rows[0].count,
      activeListings: listings.rows[0].count,
      recentApplications: recent.rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

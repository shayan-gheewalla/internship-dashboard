import { pool } from "../db.js";

// Open-source internship feeds (community-maintained listing repos on GitHub).
const SOURCES = [
  {
    key: "simplify-summer-2026",
    label: "SimplifyJobs Summer 2026 Internships",
    url: "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json",
    season: "Summer 2026",
  },
  {
    key: "simplify-new-grad",
    label: "SimplifyJobs New Grad Positions",
    url: "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json",
    season: "New Grad",
  },
];

export function listSources() {
  return SOURCES.map(({ key, label, url, season }) => ({ key, label, url, season }));
}

function normalizeListing(raw, source) {
  const id = raw.id ? `${source.key}:${raw.id}` : null;
  if (!id || !raw.company_name || !raw.title) return null;
  const locations = Array.isArray(raw.locations)
    ? raw.locations.join("; ")
    : String(raw.locations || "");
  const postedAt = raw.date_posted
    ? new Date(Number(raw.date_posted) * 1000).toISOString()
    : null;
  const season = Array.isArray(raw.terms) && raw.terms.length
    ? raw.terms.join(", ")
    : source.season;
  return {
    id,
    source: source.key,
    company: String(raw.company_name),
    title: String(raw.title),
    locations,
    url: String(raw.url || ""),
    season,
    sponsorship: String(raw.sponsorship || ""),
    active: raw.active !== false,
    posted_at: postedAt,
  };
}

async function fetchSource(source) {
  const res = await fetch(source.url, {
    headers: { "User-Agent": "internhub-dashboard" },
  });
  if (!res.ok) throw new Error(`${source.key}: HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error(`${source.key}: unexpected payload`);
  return data
    .map((raw) => normalizeListing(raw, source))
    .filter(Boolean);
}

async function upsertListings(listings) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const l of listings) {
      await client.query(
        `INSERT INTO feed_listings
           (id, source, company, title, locations, url, season, sponsorship, active, posted_at, fetched_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now())
         ON CONFLICT (id) DO UPDATE SET
           company = EXCLUDED.company,
           title = EXCLUDED.title,
           locations = EXCLUDED.locations,
           url = EXCLUDED.url,
           season = EXCLUDED.season,
           sponsorship = EXCLUDED.sponsorship,
           active = EXCLUDED.active,
           posted_at = EXCLUDED.posted_at,
           fetched_at = now()`,
        [l.id, l.source, l.company, l.title, l.locations, l.url, l.season, l.sponsorship, l.active, l.posted_at]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function refreshFeeds({ force = false } = {}) {
  const maxAgeHours = Number(process.env.FEED_REFRESH_HOURS || 6);
  const results = [];
  for (const source of SOURCES) {
    try {
      if (!force) {
        const { rows } = await pool.query(
          "SELECT last_fetched FROM feed_meta WHERE source = $1",
          [source.key]
        );
        if (rows.length) {
          const ageMs = Date.now() - new Date(rows[0].last_fetched).getTime();
          if (ageMs < maxAgeHours * 3600 * 1000) {
            results.push({ source: source.key, skipped: true });
            continue;
          }
        }
      }
      const listings = await fetchSource(source);
      await upsertListings(listings);
      await pool.query(
        `INSERT INTO feed_meta (source, last_fetched, last_count, last_error)
         VALUES ($1, now(), $2, NULL)
         ON CONFLICT (source) DO UPDATE
           SET last_fetched = now(), last_count = $2, last_error = NULL`,
        [source.key, listings.length]
      );
      results.push({ source: source.key, count: listings.length });
      console.log(`Feed refresh: ${source.key} -> ${listings.length} listings`);
    } catch (err) {
      console.error(`Feed refresh failed for ${source.key}: ${err.message}`);
      await pool.query(
        `INSERT INTO feed_meta (source, last_fetched, last_count, last_error)
         VALUES ($1, now(), 0, $2)
         ON CONFLICT (source) DO UPDATE SET last_error = $2`,
        [source.key, err.message]
      ).catch(() => {});
      results.push({ source: source.key, error: err.message });
    }
  }
  return results;
}

export function startFeedScheduler() {
  const hours = Number(process.env.FEED_REFRESH_HOURS || 6);
  refreshFeeds().catch((err) => console.error("Initial feed refresh failed:", err.message));
  setInterval(() => {
    refreshFeeds().catch((err) => console.error("Scheduled feed refresh failed:", err.message));
  }, hours * 3600 * 1000);
}

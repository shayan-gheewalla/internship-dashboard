import express from "express";
import cors from "cors";
import { initDb } from "./db.js";
import { requireAuth } from "./middleware/auth.js";
import { startFeedScheduler } from "./services/feedAggregator.js";
import authRoutes from "./routes/auth.js";
import applicationRoutes from "./routes/applications.js";
import reviewRoutes from "./routes/reviews.js";
import feedRoutes from "./routes/feeds.js";
import statsRoutes from "./routes/stats.js";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set — refusing to start");
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/applications", requireAuth, applicationRoutes);
app.use("/api/reviews", requireAuth, reviewRoutes);
app.use("/api/feeds", requireAuth, feedRoutes);
app.use("/api/stats", requireAuth, statsRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const port = Number(process.env.PORT || 4000);

initDb()
  .then(() => {
    startFeedScheduler();
    app.listen(port, () => console.log(`API listening on :${port}`));
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

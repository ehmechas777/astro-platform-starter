import cors from "cors";
import express from "express";
import pkg from "pg";
import { calculateMetrics, nextRecommendation } from "./ames.js";

const { Pool } = pkg;
const app = express();

const pool = new Pool({
  user: process.env.DB_USER || "fintech",
  host: process.env.DB_HOST || "db",
  database: process.env.DB_NAME || "edfintech",
  password: process.env.DB_PASSWORD || "fintech",
  port: Number(process.env.DB_PORT || 5432),
});

app.use(express.json());
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  })
);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/users", async (req, res) => {
  try {
    const { role, age, parent_id } = req.body;
    const userResult = await pool.query(
      "INSERT INTO users (role, age, parent_id) VALUES ($1, $2, $3) RETURNING *",
      [role, age, parent_id ?? null]
    );

    await pool.query("INSERT INTO wallet (user_id, balance) VALUES ($1, 0)", [
      userResult.rows[0].id,
    ]);

    res.status(201).json(userResult.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Unable to create user", detail: error.message });
  }
});

app.post("/learning", async (req, res) => {
  try {
    const { user_id, score } = req.body;
    await pool.query(
      "INSERT INTO learning_scores (user_id, score) VALUES ($1, $2)",
      [user_id, score]
    );
    res.json({ status: "ok" });
  } catch (error) {
    res.status(500).json({ error: "Unable to store learning score", detail: error.message });
  }
});

app.post("/events", async (req, res) => {
  try {
    const { user_id, event_type } = req.body;

    await pool.query("INSERT INTO events (user_id, event_type) VALUES ($1, $2)", [
      user_id,
      event_type,
    ]);

    if (event_type === "module_completed") {
      await pool.query("UPDATE wallet SET balance = balance + 5 WHERE user_id = $1", [
        user_id,
      ]);
      await pool.query(
        "INSERT INTO transactions (user_id, type, amount) VALUES ($1, 'reward', 5)",
        [user_id]
      );
    }

    res.json({ status: "ok" });
  } catch (error) {
    res.status(500).json({ error: "Unable to register event", detail: error.message });
  }
});

app.get("/wallet/:id", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM wallet WHERE user_id = $1", [
      req.params.id,
    ]);
    res.json(result.rows[0] || null);
  } catch (error) {
    res.status(500).json({ error: "Unable to load wallet", detail: error.message });
  }
});

app.get("/recommendations/:id", async (req, res) => {
  try {
    const userId = Number(req.params.id);

    const [eventsResult, learningResult, txResult] = await Promise.all([
      pool.query("SELECT event_type FROM events WHERE user_id = $1", [userId]),
      pool.query("SELECT score FROM learning_scores WHERE user_id = $1", [userId]),
      pool.query("SELECT type, amount FROM transactions WHERE user_id = $1", [userId]),
    ]);

    const metrics = calculateMetrics(
      eventsResult.rows,
      learningResult.rows,
      txResult.rows
    );

    const engagement = eventsResult.rows.length;
    const recommendation = nextRecommendation({ ...metrics, engagement });

    const stored = await pool.query(
      "INSERT INTO recommendations (user_id, module_key, reason) VALUES ($1, $2, $3) RETURNING *",
      [userId, recommendation.module_key, recommendation.reason]
    );

    res.json({ metrics, recommendation: stored.rows[0] });
  } catch (error) {
    res.status(500).json({ error: "Unable to generate recommendation", detail: error.message });
  }
});

app.get("/risk/:id", async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const inactivityResult = await pool.query(
      `SELECT MAX(timestamp) AS last_activity
       FROM events
       WHERE user_id = $1`,
      [userId]
    );

    const lastActivity = inactivityResult.rows[0]?.last_activity;

    if (!lastActivity) {
      return res.json({ user_id: userId, risk: true, reason: "No activity yet" });
    }

    const diffMs = Date.now() - new Date(lastActivity).getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    res.json({
      user_id: userId,
      risk: diffDays >= 3,
      days_inactive: Number(diffDays.toFixed(2)),
    });
  } catch (error) {
    res.status(500).json({ error: "Unable to calculate churn risk", detail: error.message });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Backend running on ${port}`);
});

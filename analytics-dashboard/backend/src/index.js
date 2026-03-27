import cors from "cors";
import express from "express";
import pkg from "pg";
import { generateInsights } from "./insights.js";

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
    origin: process.env.DASHBOARD_ORIGIN || "http://localhost:5174",
  })
);

async function getScalar(query, params = [], mapper = Number) {
  const result = await pool.query(query, params);
  const value = Object.values(result.rows[0] || {})[0];
  return mapper(value ?? 0);
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/metrics/dau", async (_req, res) => {
  const dau = await getScalar(
    `SELECT COUNT(DISTINCT user_id) AS dau
     FROM events
     WHERE timestamp > NOW() - INTERVAL '1 day'`
  );

  res.json({ dau });
});

app.get("/metrics/retention", async (_req, res) => {
  const [newUsers, day1, day7, day30] = await Promise.all([
    getScalar(
      `SELECT COUNT(*) AS users
       FROM users
       WHERE EXISTS (
         SELECT 1 FROM events e
         WHERE e.user_id = users.id
           AND e.timestamp <= NOW() - INTERVAL '30 days'
       )`
    ),
    getScalar(
      `SELECT COUNT(DISTINCT e.user_id) AS retained
       FROM events e
       WHERE e.timestamp > NOW() - INTERVAL '1 day'`
    ),
    getScalar(
      `SELECT COUNT(DISTINCT e.user_id) AS retained
       FROM events e
       WHERE e.timestamp > NOW() - INTERVAL '7 days'`
    ),
    getScalar(
      `SELECT COUNT(DISTINCT e.user_id) AS retained
       FROM events e
       WHERE e.timestamp > NOW() - INTERVAL '30 days'`
    ),
  ]);

  const denominator = newUsers || 1;

  res.json({
    day1: day1 / denominator,
    day7: day7 / denominator,
    day30: day30 / denominator,
  });
});

app.get("/metrics/wallet", async (_req, res) => {
  const [avgBalance, currentMonth, previousMonth] = await Promise.all([
    getScalar("SELECT COALESCE(AVG(balance), 0) AS avg_balance FROM wallet"),
    getScalar(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM transactions
       WHERE type = 'reward' AND created_at >= date_trunc('month', NOW())`
    ),
    getScalar(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM transactions
       WHERE type = 'reward'
         AND created_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
         AND created_at < date_trunc('month', NOW())`
    ),
  ]);

  const walletGrowthRate = previousMonth > 0 ? (currentMonth - previousMonth) / previousMonth : 0;

  res.json({ avg_balance: avgBalance, wallet_growth_rate: walletGrowthRate });
});

app.get("/metrics/overview", async (_req, res) => {
  const [dau, mau, dauPrevWeek, families, retention, walletMetrics, fcs, elr, pti, cts] =
    await Promise.all([
      getScalar(
        `SELECT COUNT(DISTINCT user_id) AS dau
         FROM events
         WHERE timestamp > NOW() - INTERVAL '1 day'`
      ),
      getScalar(
        `SELECT COUNT(DISTINCT user_id) AS mau
         FROM events
         WHERE timestamp > NOW() - INTERVAL '30 days'`
      ),
      getScalar(
        `SELECT COUNT(DISTINCT user_id) AS dau
         FROM events
         WHERE timestamp > NOW() - INTERVAL '8 days'
           AND timestamp <= NOW() - INTERVAL '7 days'`
      ),
      getScalar(
        `SELECT COUNT(*) AS families
         FROM users
         WHERE role = 'parent' OR parent_id IS NULL`
      ),
      (async () => {
        const result = await pool.query(
          `SELECT
             COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '1 day' THEN user_id END) AS day1,
             COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '7 day' THEN user_id END) AS day7,
             COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '30 day' THEN user_id END) AS day30,
             GREATEST(COUNT(DISTINCT user_id), 1) AS base
           FROM events
           WHERE timestamp > NOW() - INTERVAL '30 day'`
        );
        const row = result.rows[0];
        return {
          day1: Number(row.day1) / Number(row.base),
          day7: Number(row.day7) / Number(row.base),
          day30: Number(row.day30) / Number(row.base),
        };
      })(),
      (async () => {
        const avgBalance = await getScalar("SELECT COALESCE(AVG(balance), 0) AS avg_balance FROM wallet");
        const [currentMonth, previousMonth] = await Promise.all([
          getScalar(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM transactions
             WHERE type = 'reward' AND created_at >= date_trunc('month', NOW())`
          ),
          getScalar(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM transactions
             WHERE type = 'reward'
               AND created_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
               AND created_at < date_trunc('month', NOW())`
          ),
        ]);
        return {
          avg_balance: avgBalance,
          wallet_growth_rate: previousMonth > 0 ? (currentMonth - previousMonth) / previousMonth : 0,
        };
      })(),
      getScalar("SELECT COALESCE(AVG(score), 0) AS fcs FROM learning_scores"),
      (async () => {
        const result = await pool.query(
          `SELECT
             COALESCE(SUM(CASE WHEN t.type = 'reward' THEN t.amount ELSE 0 END), 0) AS rewards,
             GREATEST(COUNT(CASE WHEN e.event_type = 'module_completed' THEN 1 END), 1) AS modules
           FROM users u
           LEFT JOIN transactions t ON t.user_id = u.id
           LEFT JOIN events e ON e.user_id = u.id`
        );
        const row = result.rows[0];
        return Number(row.rewards) / Number(row.modules);
      })(),
      (async () => {
        const result = await pool.query(
          `SELECT
             COUNT(DISTINCT CASE WHEN child.parent_id IS NOT NULL THEN child.id END) AS children,
             COUNT(DISTINCT CASE WHEN parent.id IS NOT NULL AND pe.id IS NOT NULL THEN child.id END) AS parent_active_children
           FROM users child
           LEFT JOIN users parent ON parent.id = child.parent_id
           LEFT JOIN events pe ON pe.user_id = parent.id
           WHERE child.role = 'child'`
        );
        const row = result.rows[0];
        const children = Number(row.children) || 1;
        return Number(row.parent_active_children) / children;
      })(),
      (async () => {
        const result = await pool.query(
          `SELECT
             COALESCE(SUM(CASE WHEN t.type = 'reward' THEN t.amount ELSE 0 END), 0) AS reward_sum,
             GREATEST(COUNT(CASE WHEN e.event_type = 'module_completed' THEN 1 END), 1) AS time_spent
           FROM transactions t
           FULL OUTER JOIN events e ON e.user_id = t.user_id`
        );
        const row = result.rows[0];
        return Number(row.reward_sum) / Number(row.time_spent);
      })(),
    ]);

  const weeklyGrowthRate = dauPrevWeek > 0 ? (dau - dauPrevWeek) / dauPrevWeek : 0;
  const conversionToInvestment = await getScalar(
    `SELECT
       COALESCE(
         COUNT(DISTINCT CASE WHEN t.type = 'investment' THEN u.id END)::decimal
         / NULLIF(COUNT(DISTINCT CASE WHEN u.role = 'child' THEN u.id END), 0),
         0
       ) AS conversion
     FROM users u
     LEFT JOIN transactions t ON t.user_id = u.id`
  );

  const ltv = await getScalar(
    `SELECT
       COALESCE(SUM(t.amount), 0) / GREATEST(COUNT(DISTINCT COALESCE(u.parent_id, u.id)), 1) AS ltv_family
     FROM transactions t
     JOIN users u ON u.id = t.user_id`
  );

  const metrics = {
    growth: {
      dau,
      mau,
      new_families: families,
      weekly_growth_rate: weeklyGrowthRate,
    },
    retention,
    monetization: {
      ltv_per_family: ltv,
      cac_simulated: 12,
      avg_wallet_balance: walletMetrics.avg_balance,
      wallet_growth_rate: walletMetrics.wallet_growth_rate,
      conversion_to_investment: conversionToInvestment,
    },
    moat: {
      fcs,
      elr,
      pti,
      cts,
    },
  };

  res.json({
    metrics,
    insights: generateInsights(metrics),
  });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Metrics API running on ${port}`);
});

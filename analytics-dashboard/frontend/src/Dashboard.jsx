import { useEffect, useMemo, useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from "recharts";

const API_BASE_URL = import.meta.env.VITE_METRICS_API_BASE_URL || "http://localhost:4000";

function formatPct(value) {
  return `${(Number(value) * 100).toFixed(1)}%`;
}

export default function Dashboard() {
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/metrics/overview`)
      .then((res) => res.json())
      .then((data) => setPayload(data));
  }, []);

  const growthData = useMemo(() => {
    if (!payload) return [];

    return [
      { name: "DAU", value: payload.metrics.growth.dau },
      { name: "MAU", value: payload.metrics.growth.mau },
      { name: "Families", value: payload.metrics.growth.new_families },
    ];
  }, [payload]);

  const retentionData = useMemo(() => {
    if (!payload) return [];

    return [
      { day: "D1", value: payload.metrics.retention.day1 * 100 },
      { day: "D7", value: payload.metrics.retention.day7 * 100 },
      { day: "D30", value: payload.metrics.retention.day30 * 100 },
    ];
  }, [payload]);

  if (!payload) {
    return <main className="container">Loading investor-grade metrics...</main>;
  }

  const { metrics, insights } = payload;

  return (
    <main className="container">
      <h1>📊 Investor Dashboard</h1>
      <p className="subtitle">Narrativa cuantitativa para Growth + Retention + Monetization.</p>

      <section className="grid">
        <article className="card">
          <h2>Growth</h2>
          <p>DAU: {metrics.growth.dau}</p>
          <p>MAU: {metrics.growth.mau}</p>
          <p>Weekly Growth: {formatPct(metrics.growth.weekly_growth_rate)}</p>
          <ResponsiveContainer width="100%" height={190}>
            <BarChart data={growthData}>
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#4f46e5" />
            </BarChart>
          </ResponsiveContainer>
        </article>

        <article className="card">
          <h2>Retention</h2>
          <p>D1: {formatPct(metrics.retention.day1)}</p>
          <p>D7: {formatPct(metrics.retention.day7)}</p>
          <p>D30: {formatPct(metrics.retention.day30)}</p>
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={retentionData}>
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#059669" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </article>

        <article className="card">
          <h2>Monetización</h2>
          <p>LTV / familia: ${Number(metrics.monetization.ltv_per_family).toFixed(2)}</p>
          <p>CAC simulado: ${Number(metrics.monetization.cac_simulated).toFixed(2)}</p>
          <p>Wallet growth: {formatPct(metrics.monetization.wallet_growth_rate)}</p>
          <p>Conversion a inversión: {formatPct(metrics.monetization.conversion_to_investment)}</p>
        </article>

        <article className="card">
          <h2>Moat</h2>
          <p>FCS: {Number(metrics.moat.fcs).toFixed(2)}</p>
          <p>ELR: {Number(metrics.moat.elr).toFixed(2)}</p>
          <p>PTI: {formatPct(metrics.moat.pti)}</p>
          <p>CTS: {Number(metrics.moat.cts).toFixed(2)}</p>
        </article>
      </section>

      <section className="card insights">
        <h2>🤖 AI Investor Insights</h2>
        <ul>
          {insights.map((insight) => (
            <li key={insight}>{insight}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

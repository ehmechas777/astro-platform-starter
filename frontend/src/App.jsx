import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export default function App() {
  const [balance, setBalance] = useState(0);
  const [recommendation, setRecommendation] = useState(null);
  const [risk, setRisk] = useState(null);

  const loadWallet = async () => {
    const res = await fetch(`${API_BASE_URL}/wallet/1`);
    const data = await res.json();
    setBalance(Number(data?.balance || 0));
  };

  const loadRisk = async () => {
    const res = await fetch(`${API_BASE_URL}/risk/1`);
    const data = await res.json();
    setRisk(data);
  };

  const completeModule = async () => {
    await fetch(`${API_BASE_URL}/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ user_id: 1, event_type: "module_completed" }),
    });

    await fetch(`${API_BASE_URL}/learning`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ user_id: 1, score: 82 }),
    });

    await loadWallet();
    await loadRisk();
  };

  const fetchRecommendation = async () => {
    const res = await fetch(`${API_BASE_URL}/recommendations/1`);
    const data = await res.json();
    setRecommendation(data);
  };

  useEffect(() => {
    loadWallet();
    loadRisk();
  }, []);

  return (
    <main className="container">
      <h1>🚀 EdFintech MVP Deployable</h1>
      <p className="balance">💰 Balance: ${balance.toFixed(2)}</p>

      <div className="actions">
        <button onClick={completeModule}>Completar módulo (+$5)</button>
        <button onClick={fetchRecommendation}>Generar recomendación IA</button>
      </div>

      {recommendation?.recommendation && (
        <section className="card">
          <h2>🧠 Recomendación AMES</h2>
          <p>Módulo: {recommendation.recommendation.module_key}</p>
          <p>Motivo: {recommendation.recommendation.reason}</p>
          <p>FCS: {Number(recommendation.metrics?.FCS || 0).toFixed(2)}</p>
          <p>ELR: {Number(recommendation.metrics?.ELR || 0).toFixed(2)}</p>
        </section>
      )}

      {risk && (
        <section className="card">
          <h2>⚠️ Riesgo de churn</h2>
          <p>Estado: {risk.risk ? "En riesgo" : "Activo"}</p>
          <p>Días inactivo: {risk.days_inactive ?? "N/A"}</p>
        </section>
      )}
    </main>
  );
}

export function calculateMetrics(events = [], learning = [], transactions = []) {
  const modules = events.filter((e) => e.event_type === "module_completed").length;
  const rewards = transactions
    .filter((t) => t.type === "reward")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalScore = learning.reduce((sum, item) => sum + Number(item.score), 0);

  return {
    FCS: learning.length ? totalScore / learning.length : 0,
    ELR: rewards / (modules || 1),
  };
}

export function nextRecommendation({ FCS = 0, engagement = 0 }) {
  if (FCS < 60) {
    return {
      module_key: "fin-basics-01",
      reason: "Reforzar fundamentos financieros por score bajo",
    };
  }

  if (engagement < 3) {
    return {
      module_key: "habit-streak-01",
      reason: "Subir engagement con un módulo corto gamificado",
    };
  }

  return {
    module_key: "investing-01",
    reason: "Usuario listo para contenidos de inversión inicial",
  };
}

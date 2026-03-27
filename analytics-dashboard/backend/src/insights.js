export function generateInsights(metrics) {
  const insights = [];

  if (metrics.growth.weekly_growth_rate > 0.1) {
    insights.push("🚀 Strong user growth momentum");
  }

  if (metrics.retention.day7 >= 0.4) {
    insights.push("🔥 Strong retention (PMF signal)");
  }

  if (metrics.moat.pti >= 0.6) {
    insights.push("👨‍👩‍👧 High parental engagement (monetization driver)");
  }

  if (metrics.monetization.wallet_growth_rate > 0.15) {
    insights.push("💰 Wallet growth indicates strong capital formation behavior");
  }

  if (metrics.moat.cts > 0) {
    insights.push("🧠 Positive CTS: app time is translating into financial capital");
  }

  return insights;
}

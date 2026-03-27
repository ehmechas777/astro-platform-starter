-- DAU / MAU
SELECT COUNT(DISTINCT user_id) AS dau
FROM events
WHERE timestamp > NOW() - INTERVAL '1 day';

SELECT COUNT(DISTINCT user_id) AS mau
FROM events
WHERE timestamp > NOW() - INTERVAL '30 day';

-- Day 1 / 7 / 30 retention
SELECT
  COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '1 day' THEN user_id END)::decimal
    / NULLIF(COUNT(DISTINCT user_id), 0) AS day1_retention,
  COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '7 day' THEN user_id END)::decimal
    / NULLIF(COUNT(DISTINCT user_id), 0) AS day7_retention,
  COUNT(DISTINCT CASE WHEN timestamp > NOW() - INTERVAL '30 day' THEN user_id END)::decimal
    / NULLIF(COUNT(DISTINCT user_id), 0) AS day30_retention
FROM events
WHERE timestamp > NOW() - INTERVAL '30 day';

-- LTV por familia
SELECT
  COALESCE(SUM(t.amount), 0) / GREATEST(COUNT(DISTINCT COALESCE(u.parent_id, u.id)), 1) AS ltv_per_family
FROM transactions t
JOIN users u ON u.id = t.user_id;

-- PTI (parent-active children / children)
SELECT
  COUNT(DISTINCT CASE WHEN child.parent_id IS NOT NULL THEN child.id END) AS children,
  COUNT(DISTINCT CASE WHEN parent.id IS NOT NULL AND pe.id IS NOT NULL THEN child.id END) AS parent_active_children
FROM users child
LEFT JOIN users parent ON parent.id = child.parent_id
LEFT JOIN events pe ON pe.user_id = parent.id
WHERE child.role = 'child';

-- CTS (capitalización del tiempo)
SELECT
  COALESCE(SUM(CASE WHEN t.type = 'reward' THEN t.amount ELSE 0 END), 0)
  / GREATEST(COUNT(CASE WHEN e.event_type = 'module_completed' THEN 1 END), 1) AS cts
FROM transactions t
FULL OUTER JOIN events e ON e.user_id = t.user_id;

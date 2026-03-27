# EdFintech App (MVP deployable + Investor Dashboard)

Arquitectura full-stack con Docker Compose:

- `db`: PostgreSQL 15 con esquema inicial
- `backend`: Node.js + Express + PostgreSQL (producto principal)
- `frontend`: React + Vite (app principal)
- `metrics-api`: Node.js + Express + PostgreSQL (KPIs para VC)
- `investor-dashboard`: React + Vite + Recharts (analytics para inversionistas)

## Ejecutar

```bash
docker-compose up --build
```

Servicios:

- App Frontend: http://localhost:5173
- App Backend: http://localhost:3000
- App Health: http://localhost:3000/health
- Metrics API: http://localhost:4000
- Metrics Health: http://localhost:4000/health
- Investor Dashboard: http://localhost:5174

## Endpoints app principal

- `POST /users`
- `POST /events`
- `GET /wallet/:id`
- `POST /learning`
- `GET /recommendations/:id`
- `GET /risk/:id`

## Endpoints investor dashboard

- `GET /metrics/dau`
- `GET /metrics/retention`
- `GET /metrics/wallet`
- `GET /metrics/overview`

## Carpeta analytics-dashboard

```bash
analytics-dashboard/
├── frontend      # dashboard React + Recharts
├── backend       # metrics API
├── queries       # SQL de KPIs
└── ai-insights   # narrativa automática para inversionistas
```

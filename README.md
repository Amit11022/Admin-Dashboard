# AdminHub — Full-Stack Admin Dashboard

A MERN monorepo (`client/` + `server/`) **Admin Dashboard** built with **React · Node.js · Express · MongoDB**, featuring live KPI statistics, full user management, interactive charts & downloadable reports, complete CRUD operations, and an automatic audit log.

## Features

- **Dashboard Statistics**: Live MongoDB aggregation pipelines for total revenue, active users, order volume, low-stock alerts, month-over-month percentage deltas, and recent activity.
- **User Management**: Search, filter by role/status, sort columns, paginate, inspect user profiles with order history, create/edit/delete users, and run bulk activate/suspend/delete actions.
- **Charts & Reports**: Interactive Recharts visualizations (Area, Bar, Pie/Donut) with `3M / 6M / 12M` horizons, financial tables, printable reports, and **CSV / JSON** export downloads.
- **Full CRUD Operations**: Complete Create, Read, Update, Delete workflows across **Users**, **Products**, and **Orders**, with server-side validation and automatic **Audit & Activity Log** tracking.
- **Authentication & Demo Access**: JWT-authenticated API (`POST /api/auth/login`, `POST /api/auth/demo`) with automatic demo session bootstrap and sign-out/sign-in support.

## Project Structure

```
Admin Dashboard/
├── package.json         # Root scripts (dev, build, test, seed)
├── render.yaml          # Render Blueprint for server/ (npm start -> src/index.js)
├── server/              # Express + Mongoose + MongoDB REST API
│   ├── api/index.js     # Optional Vercel serverless entrypoint
│   ├── vercel.json      # Optional Vercel serverless routing
│   ├── src/
│   │   ├── config/      # MongoDB connection (MONGO_URI / MONGODB_URI + optional fallback)
│   │   ├── middleware/  # JWT auth & centralized error handler
│   │   ├── models/      # User, Product, Order, ActivityLog schemas
│   │   ├── routes/      # auth, dashboard, users, products, orders, reports
│   │   └── seed/        # Realistic 12-month seed dataset
│   └── tests/           # Integration tests (node:test + supertest)
└── client/              # React 19 + Vite + Tailwind CSS v4 + Recharts
    ├── vercel.json      # Vercel SPA rewrite configuration
    └── src/
        ├── api/         # Fetch API client (uses VITE_API_URL in production)
        ├── components/  # Layout (Sidebar, Topbar) & UI primitives
        └── pages/       # Overview, Users, Products, Orders, Reports, Activity
```

## Quick Start (Local Development)

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```
2. **Configure environment** (`server/.env` from `server/.env.example`):
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/admin_dashboard
   JWT_SECRET=dev-admin-dashboard-secret-2026
   CLIENT_URL=http://localhost:5173
   ALLOW_IN_MEMORY_FALLBACK=true
   ```
   - Both `MONGO_URI` and `MONGODB_URI` are supported.
   - **Optional in-memory Mongo fallback**: when `ALLOW_IN_MEMORY_FALLBACK=true`, if a local `mongod` instance is unavailable, the API automatically spins up an in-memory MongoDB server and seeds initial data.
   - Leave `VITE_API_URL` unset locally (`client/.env.example`) so Vite proxies `/api` to `http://localhost:5000`.
3. **Run in development** (API on `http://localhost:5000`, React app on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. **Run tests & production build**:
   ```bash
   npm test
   npm run build
   ```

Default demo login: `admin@adminhub.io` / `Password123!`

---

## Deployment (Vercel Client + Render / Vercel Serverless Server)

Use a persistent **MongoDB Atlas** connection string (`MONGO_URI` or `MONGODB_URI`) in production.

> [!NOTE]
> Set `ALLOW_IN_MEMORY_FALLBACK=false` in production. An in-memory database is ephemeral and **resets on serverless cold starts** or container restarts.

### 1. Deploy Backend (`server/`) on Render (Recommended)
- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `npm start` (runs `node src/index.js`)
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `MONGO_URI` (or `MONGODB_URI`): your MongoDB Atlas SRV URI
  - `JWT_SECRET`: strong random secret
  - `CLIENT_URL`: your deployed Vercel frontend URL (supports comma-separated origins, e.g. `https://your-app.vercel.app`)
  - `ALLOW_IN_MEMORY_FALLBACK`: `false`

*(Alternatively, you can deploy `server/` as a Vercel Serverless project using the included `server/api/index.js` and `server/vercel.json` with the same environment variables; note that in-memory DB fallback is unsuitable for serverless because state resets on cold starts.)*

### 2. Deploy Frontend (`client/`) on Vercel
- **Root Directory**: `client`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_URL`: your deployed Render (or Vercel) backend origin, e.g. `https://admin-dashboard-api.onrender.com`

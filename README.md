# AdminHub — Full-Stack Admin Dashboard

A modern **React · Node.js · Express · MongoDB** Admin Dashboard featuring live KPI statistics, full user management, interactive charts & downloadable reports, complete CRUD operations, and an automatic audit log.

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
├── server/              # Express + Mongoose + MongoDB REST API
│   ├── src/
│   │   ├── config/      # MongoDB connection (+ optional in-memory fallback)
│   │   ├── middleware/  # JWT auth & centralized error handler
│   │   ├── models/      # User, Product, Order, ActivityLog schemas
│   │   ├── routes/      # auth, dashboard, users, products, orders, reports
│   │   └── seed/        # Realistic 12-month seed dataset
│   └── tests/           # Integration tests (node:test + supertest)
└── client/              # React 19 + Vite + Tailwind CSS v4 + Recharts
    └── src/
        ├── api/         # Fetch API client & export downloader
        ├── components/  # Layout (Sidebar, Topbar) & UI primitives
        └── pages/       # Overview, Users, Products, Orders, Reports, Activity
```

## Quick Start

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```
2. **Configure environment** (`server/.env` is preconfigured for local MongoDB):
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/admin_dashboard
   JWT_SECRET=dev-admin-dashboard-secret-2026
   CLIENT_URL=http://localhost:5173
   ALLOW_IN_MEMORY_FALLBACK=true
   ```
   > When `ALLOW_IN_MEMORY_FALLBACK=true`, if a local `mongod` instance is not running, the API automatically starts an in-memory MongoDB server and seeds initial data.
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

# Oasis House — Super Admin Portal

React 19 + Vite + Tailwind CSS 4 (JavaScript) front end for the Company Owner / Super Administrator of the
Oasis House Multi-Organization Product Management System, backed by Supabase (with a built-in sample-data fallback).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build
npm run lint
```

`.env.local` (see `.env.example`):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon / publishable key>
```

## Supabase setup

1. SQL Editor → run `supabase/schema.sql` (operational tables, dimensional model, views, dev RLS policies).
2. SQL Editor → run `supabase/seed.sql` (regenerate any time with `npm run seed:sql`).
3. Restart `npm run dev`, open **Data source**, press **Reload from Supabase**.

Each organization uses live data only when Supabase has products *and* sales for it; otherwise only that
organization falls back to the sample dataset. Records are never mixed across organizations
(composite `(id, org_id)` foreign keys also enforce this inside the database).

## Structure

```
src/
  lib/            constants, formatters, nav config, Supabase client
  data/           deterministic sample dataset (mirrors the SQL tables)
  services/       dataService.js (Supabase + fallback)   analytics.js (KPIs, trends, OLAP engine)
  context/        AppProvider (hash routing, global filters, data loading) + useApp
  components/     layout (Sidebar, Topbar), ui (Card, KpiCard, DataTable…), charts
  views/          Overview, Reports (+ reports/*), Catalog, Sales, Restocking, Fulfillment, DataSource
supabase/         schema.sql, seed.sql
scripts/          generate-seed.mjs
```

Routes are `#/{org}/{view}[/{reportTab}]`, e.g. `#/beverage/restocking`, `#/all/reports/olap`.
Org: `all | beverage | accessories | clothing`.

## Before production

The dev RLS policies allow the anon key to read. Add Supabase Auth, then change the policies in `schema.sql`
from `to anon, authenticated` to `to authenticated` and restrict them to the owner's account/role.

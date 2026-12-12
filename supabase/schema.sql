-- ============================================================================
-- Oasis House — Multi-Organization Product Management System
-- Operational tables + dimensional warehouse (snowflake dimensions, galaxy of facts)
-- Run this in the Supabase SQL Editor, then run supabase/seed.sql.
-- Safe to re-run: every statement is idempotent.
-- ============================================================================

-- 1) Organizations (the scope boundary for all operational data) ---------------
create table if not exists public.organizations (
  id   text primary key check (id in ('beverage', 'accessories', 'clothing')),
  name text not null
);

-- 2) Snowflake product dimension: department -> category -> product ------------
-- Every child carries org_id and uses composite FKs (id, org_id), so the database
-- itself refuses a product in Beverage that points at a Clothing category, etc.
create table if not exists public.departments (
  id     text primary key,
  org_id text not null references public.organizations(id),
  name   text not null,
  unique (id, org_id)
);

create table if not exists public.categories (
  id            text primary key,
  org_id        text not null references public.organizations(id),
  department_id text not null,
  name          text not null,
  unique (id, org_id),
  foreign key (department_id, org_id) references public.departments (id, org_id)
);

create table if not exists public.warehouses (
  id       text primary key,
  org_id   text not null references public.organizations(id),
  name     text not null,                      -- e.g. WH Main / WH East / WH West
  location text,
  unique (id, org_id)
);

-- Suppliers are managed by Beverage (supplier & restocking management).
create table if not exists public.suppliers (
  id             text primary key,
  org_id         text not null references public.organizations(id),
  name           text not null,
  lead_time_days int  not null default 5 check (lead_time_days >= 0),
  unique (id, org_id)
);

create table if not exists public.products (
  id          text primary key,
  org_id      text not null references public.organizations(id),
  category_id text not null,
  supplier_id text,
  sku         text not null unique,
  name        text not null,
  unit_price  numeric(12,2) not null check (unit_price >= 0),
  unit_cost   numeric(12,2) not null check (unit_cost  >= 0),
  is_active   boolean not null default true,
  unique (id, org_id),
  foreign key (category_id, org_id) references public.categories (id, org_id),
  foreign key (supplier_id, org_id) references public.suppliers  (id, org_id)
);

-- Stock per product per location (Clothing has WH Main / WH East / WH West).
create table if not exists public.inventory (
  id            text primary key,
  org_id        text not null references public.organizations(id),
  product_id    text not null,
  warehouse_id  text not null,
  on_hand       int  not null default 0 check (on_hand >= 0),
  reorder_point int  not null default 0 check (reorder_point >= 0),
  unique (product_id, warehouse_id),
  foreign key (product_id,   org_id) references public.products   (id, org_id),
  foreign key (warehouse_id, org_id) references public.warehouses (id, org_id)
);

-- 3) Time dimension -------------------------------------------------------------
create table if not exists public.dim_date (
  date_key     date primary key,
  year         int  not null,
  quarter      int  not null,
  month        int  not null,
  month_name   text not null,
  year_quarter text not null,                  -- '2026 Q4'
  year_month   text not null                   -- '2026-12'
);

insert into public.dim_date
select d::date, extract(year from d)::int, extract(quarter from d)::int, extract(month from d)::int,
       to_char(d, 'Mon'), to_char(d, 'YYYY') || ' Q' || extract(quarter from d)::int, to_char(d, 'YYYY-MM')
from generate_series('2024-01-01'::date, '2028-12-31'::date, interval '1 day') as d
on conflict (date_key) do nothing;

-- 4) Facts ----------------------------------------------------------------------
-- fact_sales: grain = product x month (date_key = first day of the month).
-- In production, load it from your POS / checkout transactions with an ETL job.
create table if not exists public.fact_sales (
  id            bigint generated always as identity primary key,
  org_id        text not null references public.organizations(id),
  product_id    text not null,
  date_key      date not null references public.dim_date(date_key),
  units_sold    int  not null default 0,
  net_sales     numeric(14,2) not null default 0,
  cost_of_sales numeric(14,2) not null default 0,
  unique (product_id, date_key),
  foreign key (product_id, org_id) references public.products (id, org_id)
);

-- Beverage: supplier restocking fact.
create table if not exists public.restock_orders (
  id          text primary key,
  org_id      text not null references public.organizations(id),
  supplier_id text not null,
  product_id  text not null,
  qty         int  not null check (qty > 0),
  unit_cost   numeric(12,2) not null,
  status      text not null check (status in ('Pending', 'In transit', 'Received', 'Cancelled')),
  ordered_on  date not null,
  expected_on date not null,
  received_on date,
  foreign key (supplier_id, org_id) references public.suppliers (id, org_id),
  foreign key (product_id,  org_id) references public.products  (id, org_id)
);

-- Clothing: order fulfillment fact (operational orders only — no customer records here).
create table if not exists public.fulfillment_orders (
  id           text primary key,
  org_id       text not null references public.organizations(id),
  warehouse_id text not null,
  channel      text,
  items        int  not null default 1,
  order_total  numeric(14,2) not null default 0,
  status       text not null check (status in ('Pending', 'Picking', 'Packed', 'Shipped', 'Delivered', 'Cancelled')),
  ordered_on   date not null,
  ship_by      date not null,                  -- SLA: ship no later than this date
  shipped_on   date,
  delivered_on date,
  foreign key (warehouse_id, org_id) references public.warehouses (id, org_id)
);

create index if not exists idx_fact_sales_org_date on public.fact_sales (org_id, date_key);
create index if not exists idx_inventory_product   on public.inventory (product_id);
create index if not exists idx_restock_org_date    on public.restock_orders (org_id, ordered_on);
create index if not exists idx_fulfil_org_date     on public.fulfillment_orders (org_id, ordered_on);

-- 5) BI-friendly views (use these from Metabase / Power BI / SQL, or for OLAP drill-down)
create or replace view public.v_sales_cube with (security_invoker = true) as
select f.org_id, o.name as organization, d.name as department, c.name as category,
       p.id as product_id, p.name as product, p.sku,
       t.year, t.quarter, t.year_quarter, t.year_month,
       f.units_sold, f.net_sales, f.cost_of_sales, f.net_sales - f.cost_of_sales as gross_profit
from public.fact_sales f
join public.dim_date      t on t.date_key = f.date_key
join public.products      p on p.id = f.product_id
join public.categories    c on c.id = p.category_id
join public.departments   d on d.id = c.department_id
join public.organizations o on o.id = f.org_id;

create or replace view public.v_stock_status with (security_invoker = true) as
select p.org_id, p.id as product_id, p.sku, p.name, c.name as category,
       sum(i.on_hand) as on_hand, sum(i.reorder_point) as reorder_point,
       case when sum(i.on_hand) <= 0 then 'out'
            when sum(i.on_hand) <= sum(i.reorder_point) then 'low' else 'ok' end as status
from public.products p
join public.categories c on c.id = p.category_id
left join public.inventory i on i.product_id = p.id
where p.is_active
group by p.org_id, p.id, p.sku, p.name, c.name;

-- 6) Row Level Security ----------------------------------------------------------
-- The Super Admin portal is read-only. These policies let the browser (anon key) read
-- the data while you develop. BEFORE PRODUCTION: add Supabase Auth, then change
-- "to anon, authenticated" to "to authenticated" and restrict to the owner's user id / role.
do $$
declare t text;
begin
  foreach t in array array['organizations','departments','categories','warehouses','suppliers','products',
                           'inventory','dim_date','fact_sales','restock_orders','fulfillment_orders']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dev read %1$s" on public.%1$I', t);
    execute format('create policy "dev read %1$s" on public.%1$I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

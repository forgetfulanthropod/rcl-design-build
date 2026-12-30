-- Takeoff lines uploaded against a job (CSV: item, description, unit, quantity, unit_cost).
create table if not exists takeoff_lines (
  id text primary key,
  company_id text not null references companies (id) on delete cascade,
  project_id text not null references projects (id) on delete cascade,
  item text not null,
  description text not null,
  unit text not null default '',
  quantity numeric not null,
  unit_cost numeric not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists takeoff_lines_project_idx on takeoff_lines (project_id);

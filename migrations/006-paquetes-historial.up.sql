create table if not exists mr_paquetes_historial (
  emp text not null references empresas(id) on delete restrict,
  id bigint generated always as identity primary key,
  rubro text not null,
  de integer not null,
  a integer not null,
  cambios jsonb not null default '{}'::jsonb,
  fecha timestamptz not null default now()
)
-- siguiente sentencia
create index if not exists mr_paquetes_historial_emp on mr_paquetes_historial(emp,fecha desc)

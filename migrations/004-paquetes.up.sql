create table if not exists mr_paquetes (
  emp text not null references empresas(id) on delete restrict,
  rubro text not null,
  version integer not null,
  aplicado timestamptz not null default now(),
  primary key (emp,rubro)
)

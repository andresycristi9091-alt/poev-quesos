create table if not exists mr_llamadas_ia (
  emp text not null references empresas(id) on delete restrict,
  id bigint generated always as identity primary key,
  proveedor text not null,
  operacion text not null,
  tokens_entrada integer,
  tokens_salida integer,
  duracion_ms integer not null,
  estado text not null,
  creada timestamptz not null default now()
)

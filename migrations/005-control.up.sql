create table if not exists mr_eventos (
  emp text not null,
  proceso uuid not null,
  id bigint generated always as identity primary key,
  anterior text not null,
  estado text not null,
  version int not null,
  usuario text not null,
  rol text not null,
  fecha timestamptz not null default now(),
  comentario text not null default '',
  foreign key (emp,proceso) references mr_procesos(emp,id)
)
-- siguiente sentencia
create index if not exists mr_eventos_por_proceso on mr_eventos(emp,proceso,id desc)
-- siguiente sentencia
create table if not exists mr_versiones (
  emp text not null,
  proceso uuid not null,
  version int not null,
  codigo text not null,
  tipo text not null,
  modelo jsonb not null,
  firmas jsonb not null,
  estado text not null,
  fecha timestamptz not null,
  primary key (emp,proceso,version),
  foreign key (emp,proceso) references mr_procesos(emp,id)
)
-- siguiente sentencia
create index if not exists mr_pendientes_fecha on mr_procesos(emp,estado,actualizada desc)
-- siguiente sentencia
alter table mr_organizaciones add column if not exists plantillas jsonb not null default '{}'::jsonb

create table if not exists mr_analisis (
  emp text not null references empresas(id) on delete restrict,
  id uuid not null,
  hash text not null,
  nombre text not null,
  blob text,
  contenido jsonb not null,
  candidatos jsonb not null,
  creado timestamptz not null default now(),
  primary key (emp,id),
  unique (emp,hash)
)
-- siguiente sentencia
create table if not exists mr_procesos (
  emp text not null references empresas(id) on delete restrict,
  id uuid not null,
  codigo text not null,
  tipo text not null,
  modelo jsonb not null,
  estado text not null default 'Borrador' check (estado in ('Borrador','En validación','En revisión','Aprobado','Obsoleto')),
  version int not null default 0,
  revision int not null default 0,
  analisis uuid,
  candidato int,
  vigente int,
  actualizada timestamptz not null default now(),
  primary key (emp,id),
  unique (emp,codigo),
  unique (emp,analisis,candidato),
  foreign key (emp,analisis) references mr_analisis(emp,id)
)
-- siguiente sentencia
create index if not exists mr_procesos_emp_fecha on mr_procesos(emp,actualizada desc)

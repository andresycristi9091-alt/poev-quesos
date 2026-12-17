create table if not exists mr_organizaciones (
  emp text primary key references empresas(id) on delete restrict,
  formato_codigo text not null default '{AREA}-{TIPO}-{NNN}',
  ia text not null default 'desactivada' check (ia in ('desactivada','gratuita','pago')),
  rubros text[] not null default '{}',
  licencia jsonb,
  siguiente bigint not null default 0
)
-- siguiente sentencia
create table if not exists mr_catalogos (
  emp text not null references empresas(id) on delete restrict,
  clase text not null check (clase in ('etapa','producto','tipo')),
  codigo text not null,
  nombre text not null,
  orden integer not null default 0,
  color text not null default '',
  archivado boolean not null default false,
  primary key (emp, clase, codigo)
)
-- siguiente sentencia
insert into mr_catalogos(emp, clase, codigo, nombre, orden)
select emp, case col when 'etapas' then 'etapa' else 'producto' end, id,
       coalesce(nullif(data->>'nombre',''), id),
       case when (data->>'orden') ~ '^[0-9]{1,7}$' then (data->>'orden')::integer else 0 end
from docs where col in ('etapas','quesos')
on conflict do nothing
-- siguiente sentencia
insert into mr_catalogos(emp, clase, codigo, nombre, orden)
select emp, 'tipo', elemento->>'id', coalesce(nullif(elemento->>'nombre',''), elemento->>'id'), posicion::int
from docs cross join lateral jsonb_array_elements(
  case when jsonb_typeof(data->'tipos') = 'array' then data->'tipos' else '[]'::jsonb end
) with ordinality as tipos(elemento,posicion)
where col = 'config' and id = 'listas' and nullif(elemento->>'id','') is not null
on conflict do nothing

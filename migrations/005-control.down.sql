drop index if exists mr_pendientes_fecha
-- siguiente sentencia
alter table if exists mr_versiones rename to mr_versiones_resguardo
-- siguiente sentencia
alter table if exists mr_eventos rename to mr_eventos_resguardo

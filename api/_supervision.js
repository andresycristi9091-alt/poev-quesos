// Una relación activa por supervisor. La identidad es el id de usuario, nunca su nombre.
async function instalar(sql) {
  await sql.transaction([
    sql`select pg_advisory_xact_lock(7272031)`,
    sql`create table if not exists sv_vinculos(
      emp text not null, supervisor integer primary key references users(id) on delete cascade,
      autor integer not null references users(id) on delete cascade, crear boolean not null default false,
      check (autor<>supervisor))`,
    sql`alter table sv_vinculos add column if not exists delegar boolean not null default false`,
    sql`create table if not exists sv_productos(
      emp text not null, clave text not null, autor integer not null, rev int not null default 0,
      fase text not null default 'En desarrollo', ronda int not null default 0,
      eventos jsonb not null default '[]', token text unique, publicado jsonb,
      primary key(emp,clave))`,
    sql`create index if not exists sv_por_autor on sv_productos(emp,autor)`,
    // lecturas de la ficha pública por QR (cuántas veces y la última), para saber si se usa y cuándo retirarla
    sql`alter table sv_productos add column if not exists lecturas int not null default 0, add column if not exists leida timestamptz`,
    sql`create table if not exists sv_envios(
      emp text not null, clave text not null, ronda int not null, contenido jsonb not null,
      primary key(emp,clave,ronda))`
  ]);
}

// Proteger también las rutas de edición anteriores a Supervisión.
async function protegido(sql,u,clave) {
  const [p]=await sql`select p.autor from sv_productos p where p.emp=${u.e} and clave=${clave}
    and (p.ronda>0 or jsonb_path_exists(p.eventos,'$[*] ? (@.accion == "observar")') or exists(select 1 from sv_vinculos v where v.emp=p.emp and v.autor=p.autor)
      or exists(select 1 from users where id=p.autor and role='supervisor'))`;
  return p;
}
module.exports={instalar,protegido};

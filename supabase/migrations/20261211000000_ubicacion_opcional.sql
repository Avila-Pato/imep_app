-- La ubicacion de la iglesia pasa a ser opcional: el pastor puede crearla
-- sin ubicacion y agregarla despues (por ejemplo, con "Usar mi ubicacion
-- actual" cuando este en el templo).
-- No cambia ningun dato: las iglesias que ya tienen ubicacion quedan igual.

alter table public.iglesias
  alter column lat drop not null,
  alter column lng drop not null;

-- o las dos o ninguna (nunca media ubicacion)
alter table public.iglesias
  add constraint iglesias_ubicacion_completa
  check ((lat is null) = (lng is null));

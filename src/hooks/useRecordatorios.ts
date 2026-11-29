import { categoriaDe } from "@/utils/categorias";
import { PUSH_ACTIVO } from "@/services/push";
import { USUARIO } from "@/assets/data/perfilMocks";
import {
  alActivarPermiso,
  avisarAhora,
  Aviso,
  configurarNotificaciones,
  NOTIS_DISPONIBLES,
  programarAvisos,
} from "@/services/notificaciones";
import {
  marcarTurnosAvisados,
  olvidarTurnosAvisados,
  marcarAnunciosAvisados,
  olvidarAnunciosAvisados,
  esAyudanteDe,
  esLiderDe,
  esMiTurno,
  firmaHorario,
  useMiId,
  TipoAviso,
  useEstudios,
  useGrupos,
  useHorarios,
  usePuede,
  useRoles,
} from "@/store/estudios";
import { estadoPeticion } from "@/utils/peticiones";
import {
  cancelacionDe,
  esCancelacion,
  fechaKey,
  horaTurno,
} from "@/utils/cultos";
import { unirTurnos } from "@/utils/turnos";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

const DIAS = 14; // se programan las proximas dos semanas

const deKey = (key: string, hora = "00:00") => {
  const [y, m, d] = key.split("-").map(Number);
  const [h, min] = hora.split(":").map(Number);
  return new Date(y, m - 1, d, h, min);
};

// Arma y programa los recordatorios segun lo que la persona tiene activado.
// Se usa una vez en el layout raiz; se rehace cuando cambian sus datos
export function useRecordatorios() {
  const {
    avisos,
    turnosEditados,
    nombre,
    iglesia,
    anuncios,
    desafios,
    mensajes,
    turnosAvisados,
    anunciosAvisados,
    publicaciones,
    revisiones,
  } = useEstudios("avisos", "turnosEditados", "nombre", "iglesia", "anuncios", "desafios", "mensajes", "turnosAvisados", "anunciosAvisados", "publicaciones", "revisiones");
  const revisa = usePuede("salas"); // pastor o lider: aprueba peticiones
  const quiere = (t: TipoAviso) => avisos[t] ?? true;
  const yo = nombre ?? USUARIO.nombre;
  const roles = useRoles();
  const grupos = useGrupos(); // las salas (para "te nombraron líder")
  const miId = useMiId();
  const horarios = useHorarios(); // los de la iglesia activa
  const nombreIglesia = iglesia?.sede;

  const lista: Aviso[] = [];
  const hoy = new Date();

  // Cultos: 2 horas antes
  if (quiere("cultos")) {
    for (let i = 0; i < DIAS; i++) {
      const dia = new Date(
        hoy.getFullYear(),
        hoy.getMonth(),
        hoy.getDate() + i,
      );
      // cancelado: ese dia no se recuerda el culto
      if (cancelacionDe(anuncios, fechaKey(dia))) continue;
      for (const h of horarios.filter((h) => h.dia === dia.getDay())) {
        const [hh, mm] = h.hora.split(":").map(Number);
        const fecha = new Date(dia);
        fecha.setHours(hh - 2, mm);
        lista.push({
          titulo: `Hoy hay culto a las ${h.hora} hrs`,
          cuerpo: `Te esperamos${iglesia ? ` en ${iglesia.sede}` : ""}.`,
          fecha,
          url: "/eventos?vista=anuncios",
        });
      }
    }
  }

  // Mis turnos: el dia anterior a las 19:00 y el mismo dia 2 horas antes.
  // Con push, los manda el servidor (recordar-turnos y recordar-pronto):
  // llegan aunque no haya abierto la app y no se repiten
  const misTurnos = unirTurnos(turnosEditados).filter((t) =>
    esMiTurno(t, yo, miId),
  );
  if (quiere("turnos") && !PUSH_ACTIVO) {
    for (const t of misTurnos) {
      const hora = horaTurno(t) ?? "19:00";
      const rol = roles.de(t.rol).label;
      const antes = deKey(t.fecha, "19:00");
      antes.setDate(antes.getDate() - 1);
      lista.push({
        titulo: "Mañana te toca servir 🙌",
        cuerpo: `${rol} · ${hora} hrs`,
        fecha: antes,
        url: "/eventos?vista=cronograma",
      });
      const hoy = deKey(t.fecha, hora);
      hoy.setHours(hoy.getHours() - 2);
      lista.push({
        titulo: `Hoy te toca: ${rol} 🙌`,
        cuerpo: `A las ${hora} hrs. ¡Gracias por servir!`,
        fecha: hoy,
        url: "/eventos?vista=cronograma",
      });
    }
  }

  // Turnos nuevos (que aun no pasan): "te asignaron" al momento.
  // La primera vez solo se anotan, para no avisar los que ya tenia
  const hoyKey = new Date().toISOString().slice(0, 10);
  const claveTurno = (t: (typeof misTurnos)[number]) =>
    `${t.fecha}|${t.rol}|${horaTurno(t) ?? ""}`;
  const nuevos = misTurnos.filter(
    (t) => t.fecha >= hoyKey && !(turnosAvisados ?? []).includes(claveTurno(t)),
  );
  const firmaNuevos = JSON.stringify(
    nuevos.map((t) => ({
      clave: claveTurno(t),
      rol: roles.de(t.rol).label,
      fecha: t.fecha,
      hora: horaTurno(t),
      // ya lo tenia anotado ese dia y rol con otra hora: le cambiaron la hora
      antes: (turnosAvisados ?? []).filter((k) =>
        k.startsWith(`${t.fecha}|${t.rol}|`),
      ),
    })),
  );
  const primeraVez = turnosAvisados === undefined;
  const avisarTurnos = quiere("turnos");
  useEffect(() => {
    const lista: {
      clave: string;
      rol: string;
      fecha: string;
      hora?: string;
      antes: string[];
    }[] = JSON.parse(firmaNuevos);
    if (!lista.length) return;
    // con push, el aviso llega del servidor (aunque la app este cerrada)
    if (!primeraVez && avisarTurnos && !PUSH_ACTIVO) {
      for (const t of lista) {
        const dia = deKey(t.fecha).toLocaleDateString("es-ES", {
          weekday: "long",
          day: "numeric",
          month: "long",
        });
        const cambioHora = t.antes.length > 0;
        avisarAhora(
          cambioHora ? "🕒 Cambió la hora de tu turno" : "Te asignaron un turno 📋",
          [
            t.rol,
            dia,
            t.hora && (cambioHora ? `ahora a las ${t.hora} hrs` : `${t.hora} hrs`),
            nombreIglesia,
          ]
            .filter(Boolean)
            .join(" · "),
          "/eventos?vista=cronograma",
        ).catch(() => {});
      }
    }
    // la hora vieja ya no cuenta (si la vuelven a cambiar, se avisa de nuevo)
    olvidarTurnosAvisados(lista.flatMap((t) => t.antes));
    marcarTurnosAvisados(lista.map((t) => t.clave));
  }, [firmaNuevos, primeraVez, avisarTurnos, nombreIglesia]);

  // Anuncios y eventos nuevos (los publico otro): "Nuevo evento" al llegar.
  // Con push llegan del servidor; esto es para Expo Go. La primera vez solo
  // se anotan los que ya habia
  const anunciosNuevos = anuncios.filter(
    (a) => !(anunciosAvisados ?? []).includes(a.id),
  );
  const firmaAnuncios = JSON.stringify(
    anunciosNuevos.map((a) => ({
      id: a.id,
      evento: a.categoria === "evento",
      cancelado: esCancelacion(a),
      titulo: a.titulo,
      descripcion: a.descripcion,
      fecha: a.fecha,
      hora: a.hora,
    })),
  );
  const primeraVezAnuncios = anunciosAvisados === undefined;
  const avisarAnuncios = quiere("anuncios");
  const avisarSalas = quiere("salas");
  useEffect(() => {
    const lista: {
      id: string;
      evento: boolean;
      cancelado: boolean;
      titulo: string;
      descripcion: string;
      fecha: string;
      hora?: string;
    }[] = JSON.parse(firmaAnuncios);
    if (!lista.length) return;
    if (!primeraVezAnuncios && avisarAnuncios && !PUSH_ACTIVO) {
      for (const a of lista) {
        const dia = deKey(a.fecha).toLocaleDateString("es-ES", {
          weekday: "short",
          day: "numeric",
          month: "short",
        });
        avisarAhora(
          a.cancelado
            ? `❌ ${a.titulo} · ${dia}`
            : a.evento
              ? `🗓️ Nuevo evento: ${a.titulo}`
              : `📣 ${a.titulo}`,
          // con la iglesia: un hermano puede estar en varias
          (a.evento
            ? [dia, a.hora, nombreIglesia]
            : [
                a.descripcion ||
                  (a.cancelado ? "Ese día no habrá culto" : dia),
                nombreIglesia,
              ]
          )
            .filter(Boolean)
            .join(" · "),
          "/eventos?vista=anuncios",
        ).catch(() => {});
      }
    }
    marcarAnunciosAvisados(lista.map((a) => a.id));
  }, [firmaAnuncios, primeraVezAnuncios, avisarAnuncios, nombreIglesia]);

  // Anuncios que cambiaron de dia, hora o lugar (los edito otro): "Cambió el
  // horario". Con push llega del servidor; esto es para Expo Go. Se anota
  // cuando y donde era cada uno; el que no estaba anotado solo se anota
  const firmas = anuncios.map((a) => ({ a, firma: firmaHorario(a) }));
  const sinAnotar = firmas.filter(
    ({ firma }) => !(anunciosAvisados ?? []).includes(firma),
  );
  const firmaCambios = JSON.stringify(
    sinAnotar.map(({ a, firma }) => ({
      firma,
      id: a.id,
      titulo: a.titulo,
      fecha: a.fecha,
      hora: a.hora,
      lugar: a.lugar,
      // ya tenia otro horario anotado: lo cambiaron
      cambio: (anunciosAvisados ?? []).some((k) => k.startsWith(`h:${a.id}=`)),
    })),
  );
  useEffect(() => {
    const lista: {
      firma: string;
      id: string;
      titulo: string;
      fecha: string;
      hora?: string;
      lugar?: string;
      cambio: boolean;
    }[] = JSON.parse(firmaCambios);
    if (!lista.length) return;
    if (avisarAnuncios && !PUSH_ACTIVO) {
      for (const a of lista.filter((x) => x.cambio)) {
        const dia = deKey(a.fecha).toLocaleDateString("es-ES", {
          weekday: "short",
          day: "numeric",
          month: "short",
        });
        avisarAhora(
          `🔄 Cambió el horario: ${a.titulo}`,
          [`Ahora: ${dia}`, a.hora, a.lugar?.trim(), nombreIglesia]
            .filter(Boolean)
            .join(" · "),
          "/eventos?vista=anuncios",
        ).catch(() => {});
      }
    }
    olvidarAnunciosAvisados(
      (anunciosAvisados ?? []).filter((k) =>
        lista.some((x) => k.startsWith(`h:${x.id}=`)),
      ),
    );
    marcarAnunciosAvisados(lista.map((x) => x.firma));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- anunciosAvisados: va en la firma
  }, [firmaCambios, avisarAnuncios, nombreIglesia]);

  // Peticiones de oracion que esperan aprobacion (solo a quien las revisa):
  // "Fulano pide oracion". Se anotan con los anuncios avisados (ids unicos)
  const peticionesNuevas = revisa
    ? publicaciones.filter(
        (p) =>
          p.mia === false &&
          estadoPeticion(p, revisiones) === "pendiente" &&
          !(anunciosAvisados ?? []).includes(p.id),
      )
    : [];
  const firmaPeticiones = JSON.stringify(
    peticionesNuevas.map((p) => ({
      id: p.id,
      autor: p.autor,
      texto: p.texto,
      grupo: p.grupo ?? "general",
    })),
  );
  useEffect(() => {
    const lista: { id: string; autor: string; texto: string; grupo: string }[] =
      JSON.parse(firmaPeticiones);
    if (!lista.length) return;
    // con push llega del servidor (avisar-peticion); esto es para Expo Go
    if (!primeraVezAnuncios && avisarSalas && !PUSH_ACTIVO) {
      for (const p of lista) {
        avisarAhora(
          `🙏 ${p.autor} pide oración`,
          [p.texto.slice(0, 90), "Toca para aprobarla o rechazarla"]
            .filter(Boolean)
            .join(" · "),
          `/sala/${p.grupo}`,
        ).catch(() => {});
      }
    }
    marcarAnunciosAvisados(lista.map((p) => p.id));
  }, [firmaPeticiones, primeraVezAnuncios, avisarSalas]);

  // Mi peticion fue aprobada (la de quien no aprueba): "Tu peticion fue
  // aprobada". Solo las aprobadas hace poco (no las viejas al reinstalar)
  const aprobadas = revisa
    ? []
    : publicaciones
        .filter(
          (p) =>
            p.mia === true &&
            revisiones[p.id]?.estado === "aprobada" &&
            !(anunciosAvisados ?? []).includes(`ap:${p.id}`),
        )
        .map((p) => ({ id: p.id, fecha: revisiones[p.id].fecha }));
  const firmaAprobadas = JSON.stringify(aprobadas);
  useEffect(() => {
    const lista: { id: string; fecha: string }[] = JSON.parse(firmaAprobadas);
    if (!lista.length) return;
    const recientes = lista.filter(
      (p) => Date.now() - Date.parse(p.fecha) < 30 * 60e3,
    );
    if (recientes.length && avisarSalas && !PUSH_ACTIVO) {
      avisarAhora(
        "🙏 Tu petición fue aprobada",
        ["Los hermanos pueden orar por ti durante 24 horas", nombreIglesia]
          .filter(Boolean)
          .join(" · "),
        "/sala/general?vista=oracion",
      ).catch(() => {});
    }
    marcarAnunciosAvisados(lista.map((p) => `ap:${p.id}`));
  }, [firmaAprobadas, avisarSalas, nombreIglesia]);

  // Aviso o devocional del lider en una sala (no los mios): si va dirigido a
  // otras personas, no me llega. Solo los recientes (no los viejos al abrir)
  const avisosLider = mensajes
    .filter(
      (m) =>
        !!m.tipo &&
        m.notificar &&
        !m.mio &&
        m.autor !== yo &&
        (!m.para?.length || m.para.includes(yo)) &&
        !(anunciosAvisados ?? []).includes(`msg:${m.id}`),
    )
    .map((m) => ({
      id: m.id,
      fecha: m.fecha,
      grupo: m.grupo,
      autor: m.autor,
      texto: m.texto,
      titulo: m.titulo,
      devocional: m.tipo === "devocional",
    }));
  const firmaAvisosLider = JSON.stringify(avisosLider);
  useEffect(() => {
    const lista: {
      id: string;
      fecha: string;
      grupo: string;
      autor: string;
      texto: string;
      titulo?: string;
      devocional: boolean;
    }[] = JSON.parse(firmaAvisosLider);
    if (!lista.length) return;
    if (avisarSalas && !PUSH_ACTIVO) {
      for (const m of lista) {
        if (Date.now() - Date.parse(m.fecha) > 30 * 60e3) continue;
        avisarAhora(
          m.devocional
            ? `📖 ${m.titulo ?? "Devocional"}`
            : m.grupo === "general"
              ? "📣 Aviso de la iglesia"
              : "📣 Aviso de tu sala",
          m.texto.slice(0, 150),
          `/sala/${m.grupo}`,
        ).catch(() => {});
      }
    }
    marcarAnunciosAvisados(lista.map((m) => `msg:${m.id}`));
  }, [firmaAvisosLider, avisarSalas]);

  // Me nombraron lider (o ayudante) de una sala: "Te nombraron líder de
  // Niños". Con push llega del servidor (avisar-sala); esto es para Expo Go.
  // Se anota con los anuncios avisados; si deja de serlo se olvida (asi, si
  // lo vuelven a nombrar, se avisa de nuevo). La primera vez solo se anotan
  const iglesiaId = iglesia?.id ?? "";
  // por mi cuenta (otro "Pato" no recibe mi aviso); sin ella, por nombre
  const misSalas = grupos
    .filter((g) => g.id !== "general")
    .flatMap((g) =>
      esLiderDe(g, yo, miId)
        ? [{ clave: `lider:${iglesiaId}:${g.id}`, id: g.id, sala: g.label, lider: true }]
        : esAyudanteDe(g, yo, miId)
          ? [{ clave: `ayuda:${iglesiaId}:${g.id}`, id: g.id, sala: g.label, lider: false }]
          : [],
    );
  const avisadas = anunciosAvisados ?? [];
  const firmaSalas = JSON.stringify(
    misSalas.filter((s) => !avisadas.includes(s.clave)),
  );
  // las que tenia en esta iglesia y ya no
  const firmaSalasQuitadas = JSON.stringify(
    avisadas.filter(
      (k) =>
        /^(lider|ayuda):/.test(k) &&
        k.split(":")[1] === iglesiaId &&
        !misSalas.some((s) => s.clave === k),
    ),
  );
  useEffect(() => {
    const lista: { clave: string; id: string; sala: string; lider: boolean }[] =
      JSON.parse(firmaSalas);
    if (!lista.length) return;
    if (!primeraVezAnuncios && !PUSH_ACTIVO) {
      for (const s of lista) {
        avisarAhora(
          s.lider
            ? `Te nombraron líder de ${s.sala} 🛡️`
            : `Ahora ayudas a administrar ${s.sala} 🛡️`,
          [
            s.lider
              ? "Ya puedes entrar a la sala: publicar avisos, encuentros y aprobar peticiones"
              : "Ya puedes entrar a la sala y ayudar a tu líder",
            nombreIglesia,
          ]
            .filter(Boolean)
            .join(" · "),
          `/sala/${s.id}`,
        ).catch(() => {});
      }
    }
    marcarAnunciosAvisados(lista.map((s) => s.clave));
  }, [firmaSalas, primeraVezAnuncios, nombreIglesia]);
  useEffect(() => {
    const claves: string[] = JSON.parse(firmaSalasQuitadas);
    if (claves.length) olvidarAnunciosAvisados(claves);
  }, [firmaSalasQuitadas]);

  // Turnos que tenia y ya no (el admin lo saco o puso a otro): "te quitaron".
  // Se compara por dia y rol (un cambio de hora no cuenta como quitado)
  const misDiaRol = new Set(misTurnos.map((t) => `${t.fecha}|${t.rol}`));
  const quitados = (turnosAvisados ?? []).filter((k) => {
    const [fecha, rol] = k.split("|");
    return fecha >= hoyKey && !misDiaRol.has(`${fecha}|${rol}`);
  });
  const firmaQuitados = JSON.stringify(quitados);
  useEffect(() => {
    const claves: string[] = JSON.parse(firmaQuitados);
    if (!claves.length) return;
    if (avisarTurnos && !PUSH_ACTIVO) {
      for (const k of claves) {
        const [fecha, rol] = k.split("|");
        const dia = deKey(fecha).toLocaleDateString("es-ES", {
          weekday: "long",
          day: "numeric",
          month: "long",
        });
        avisarAhora(
          "Te quitaron de un turno",
          [roles.de(rol).label, dia, nombreIglesia].filter(Boolean).join(" · "),
          "/eventos?vista=cronograma",
        ).catch(() => {});
      }
    }
    olvidarTurnosAvisados(claves);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roles: solo nombres
  }, [firmaQuitados, avisarTurnos]);

  // Palabra de la semana: su dia a las 9:00 (o el dia antes del plazo), si
  // aun no responde. Va con "Mi sala"
  if (quiere("salas")) {
    for (const d of desafios) {
      const meToca =
        d.elegidos.includes(yo) || d.elegidos.includes(USUARIO.nombre);
      const respondi = mensajes.some((m) => m.desafio === d.id);
      if (!meToca || respondi) continue;
      // su dia: aviso en la mañana
      const miDia = d.dias?.[yo] ?? d.dias?.[USUARIO.nombre];
      if (miDia) {
        lista.push({
          titulo: "Hoy te toca hablar de tu palabra 📖",
          cuerpo: `Comparte en tu grupo lo que te enseñó ${d.cita ?? "el versículo que elijas"}.`,
          fecha: deKey(miDia, "09:00"),
          url: `/sala/${d.grupo}`,
        });
        continue;
      }
      const fecha = deKey(d.hasta, "19:00");
      fecha.setDate(fecha.getDate() - 1);
      lista.push({
        titulo: "Te falta tu palabra de la semana 📖",
        cuerpo: d.cita
          ? `Comparte lo que te enseñó ${d.cita}.`
          : "Elige un versículo y cuéntale a tu sala qué te enseñó.",
        fecha,
        url: `/sala/${d.grupo}`,
      });
    }
  }

  // Anuncios: 2 horas antes si tiene hora; si no, a las 9:00 de ese dia.
  // Con push, el de 2 horas antes lo manda el servidor (recordar-pronto)
  if (quiere("anuncios")) {
    for (const a of anuncios) {
      if (a.hora && PUSH_ACTIVO) continue;
      if (esCancelacion(a)) continue; // ya se aviso al cancelarlo
      const fecha = a.hora ? deKey(a.fecha, a.hora) : deKey(a.fecha, "09:00");
      if (a.hora) fecha.setHours(fecha.getHours() - 2);
      lista.push({
        titulo: `Hoy: ${a.titulo || categoriaDe(a.categoria).label}`,
        cuerpo: [a.hora && `${a.hora} hrs`, a.lugar]
          .filter(Boolean)
          .join(" · "),
        fecha,
        url: "/eventos?vista=anuncios",
      });
    }
  }

  // solo se reprograma si cambio algo (no en cada render)
  const firma = JSON.stringify(
    lista.map((a) => [a.titulo, a.cuerpo, a.fecha.getTime(), a.url]),
  );

  // se vuelve a programar al activar el permiso o al volver a la app
  // (por si lo activo en los ajustes del telefono)
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    const quitar = alActivarPermiso(() => setVuelta((v) => v + 1));
    const sub = AppState.addEventListener("change", (e) => {
      if (e === "active") setVuelta((v) => v + 1);
    });
    return () => {
      quitar();
      sub.remove();
    };
  }, []);

  useEffect(() => {
    configurarNotificaciones().catch(() => {});
  }, []);

  useEffect(() => {
    if (!NOTIS_DISPONIBLES) return;
    const avisosAhora: Aviso[] = JSON.parse(firma).map(
      ([titulo, cuerpo, ms, url]: [string, string, number, string?]) => ({
        titulo,
        cuerpo,
        fecha: new Date(ms),
        url: url ?? undefined,
      }),
    );
    programarAvisos(avisosAhora).catch(() => {});
  }, [firma, vuelta]);
}

import AvatarPersona from "@/components/AvatarPersona";
import { diaCorto, ordenarHorarios } from "@/utils/horarios";
import EstadoSubida from "@/components/EstadoSubida";
import {
  BORDER,
  DARK_BG,
  DIAS_SEMANA,
  ELEVADO,
  ES_CLARO,
  LINEA,
  MUTED,
  FUENTE,
  HOME_PADDING as PADDING,
  PLACEHOLDER,
  PRIMARY,
  RADIO_BORDE,
  SPACING,
  SURFACE,
  TEXT,
  primarioAlfa,
} from "@/constants/constans";
import { useEspacioBarra } from "@/hooks/useEspacioBarra";
import {
  asignarTurno,
  cancelarCulto,
  copiarTurnos,
  fijarHoraTurno,
  quitarRol,
  reactivarCulto,
  useAvatarDe,
  useClaveSubidaCronograma,
  useEstudios,
  useHorarios,
  useHorariosConfigurados,
  useIglesia,
  useNombreIglesiaSiVarias,
  usePuede,
  useRoles,
  useSubida,
} from "@/store/estudios";
import { RolId, Turno } from "@/types/typesCronogramas";
import { confirmar } from "@/utils/confirmar";
import {
  cancelacionDe,
  horaCulto,
  horaTurno,
  horariosActuales,
} from "@/utils/cultos";
import ModalCancelarCulto from "./ModalCancelarCulto";
import { unirTurnos } from "@/utils/turnos";
import Octicons from "@expo/vector-icons/Octicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import ModalAsignar from "./ModalAsignar";
import ModalHorarios from "./ModalHorarios";
import ModalNuevaCasilla from "./ModalNuevaCasilla";

// al soltar la hoja (arrastrarla): llega sin pasarse ni rebotar
const RESORTE = { damping: 22, stiffness: 220, overshootClamping: true };

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (y: number, m: number, d: number) =>
  `${y}-${pad(m + 1)}-${pad(d)}`;

// Solo la primera letra en mayuscula ("Octubre de 2026")
const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "19:30" -> 1170 minutos
const aMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

const hoy = new Date();
const HOY_KEY = toKey(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

// Dias del mes con huecos al inicio para que el 1 caiga en su dia (Lunes primero)
function diasDelMes(y: number, m: number) {
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();
  return [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
}

const deKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const aKey = (f: Date) => toKey(f.getFullYear(), f.getMonth(), f.getDate());
// Dias de culto de la iglesia activa (los configura el pastor)
const diasCulto = () => [...new Set(horariosActuales().map((h) => h.dia))];
const esCulto = (f: Date) => diasCulto().includes(f.getDay());

// Dia de culto mas cercano desde esa fecha (ella misma si ya es de culto).
// Sin dias de culto: la misma fecha
function siguienteCulto(key: string) {
  if (!diasCulto().length) return key;
  const f = deKey(key);
  while (!esCulto(f)) f.setDate(f.getDate() + 1);
  return aKey(f);
}

// Dias entre hoy y esa fecha (negativo = ya paso)
const diasDesdeHoy = (key: string) =>
  Math.round((deKey(key).getTime() - deKey(HOY_KEY).getTime()) / 86400000);

// "Hoy" | "Mañana" | "En 3 días" | "Ayer" | "Hace 4 días"
function relativo(key: string) {
  const d = diasDesdeHoy(key);
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  if (d === -1) return "Ayer";
  return d > 0 ? `En ${d} días` : `Hace ${-d} días`;
}

const fechaLarga = (key: string) =>
  deKey(key).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

// Dias de culto de la semana (lunes a domingo) que contiene esa fecha
function cultosDeLaSemana(key: string) {
  const f = deKey(key);
  const lunes = new Date(f);
  lunes.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return diasCulto()
    .map((d) => (d + 6) % 7) // posicion desde el lunes
    .sort((x, y) => x - y)
    .map((offset) => {
      const dia = new Date(lunes);
      dia.setDate(lunes.getDate() + offset);
      return {
        key: aKey(dia),
        nombre: capitalizar(
          dia.toLocaleDateString("es-ES", { weekday: "long" }),
        ),
        numero: dia.getDate(),
      };
    });
}

// Misma fecha corrida en semanas (+1 = la proxima)
function masSemanas(key: string, semanas: number) {
  const f = deKey(key);
  f.setDate(f.getDate() + semanas * 7);
  return aKey(f);
}

const LINEA_SEP = 22; // separacion entre lineas del fondo

// Fondo de celdas: lineas punteadas y una solida cada 4 (como cuartos de hora)
function FondoCeldas({ alto }: { alto: number }) {
  return (
    <View pointerEvents="none" style={[styles.fondo, { height: alto }]}>
      <View style={styles.fondoVertical} />
      {Array.from({ length: Math.ceil(alto / LINEA_SEP) }, (_, i) => (
        <View key={i} style={[styles.fondoLinea, { top: i * LINEA_SEP }]}>
          <View
            style={i % 4 === 0 ? styles.lineaSolida : styles.lineaPunteada}
          />
        </View>
      ))}
    </View>
  );
}

export default function CronogramaView() {
  // espacio para la barra flotante y los botones del telefono
  const espacio = useEspacioBarra();
  const [mes, setMes] = useState({ y: hoy.getFullYear(), m: hoy.getMonth() });
  const [seleccionado, setSeleccionado] = useState(() =>
    siguienteCulto(HOY_KEY),
  );

  const cambiarMes = (delta: number) => {
    const d = new Date(mes.y, mes.m + delta, 1);
    setMes({ y: d.getFullYear(), m: d.getMonth() });
  };

  const titulo = capitalizar(
    new Date(mes.y, mes.m, 1).toLocaleDateString("es-ES", {
      month: "long",
      year: "numeric",
    }),
  );

  const semana = cultosDeLaSemana(seleccionado);
  // con 3+ cultos o letra grande en el telefono, el dia va abreviado
  // ("Lun 23"): el nombre completo no cabe y los dias se montan
  const { fontScale } = useWindowDimensions();
  const diaAbreviado = semana.length >= 3 || fontScale > 1.15;
  const diasSel = diasDesdeHoy(seleccionado);

  // Semana anterior / siguiente: el mismo dia de culto, 7 dias antes o
  // despues (el pastor arma la proxima semana sin esperar a que llegue)
  const cambiarSemana = (delta: number) => {
    const nueva = masSemanas(seleccionado, delta);
    const f = deKey(nueva);
    setSeleccionado(nueva);
    setMes({ y: f.getFullYear(), m: f.getMonth() });
  };
  const queSemana = (() => {
    const d = Math.round(
      (deKey(cultosDeLaSemana(seleccionado)[0]?.key ?? seleccionado).getTime() -
        deKey(cultosDeLaSemana(HOY_KEY)[0]?.key ?? HOY_KEY).getTime()) /
        (7 * 86400000),
    );
    if (d === 0) return "Esta semana";
    if (d === 1) return "Próxima semana";
    if (d === -1) return "Semana pasada";
    return d > 0 ? `En ${d} semanas` : `Hace ${-d} semanas`;
  })();

  // Turnos de ejemplo + los que asigno el admin
  const { turnosEditados, anuncios } = useEstudios(
    "turnosEditados",
    "anuncios",
  );
  // culto cancelado (es un anuncio "cancelado" de esa fecha): lo ve toda
  // la iglesia. Lo cancela quien puede publicar anuncios
  const cancelacion = cancelacionDe(anuncios, seleccionado);
  const puedeAnunciar = usePuede("anuncios");
  const [cancelando, setCancelando] = useState(false);
  const claveSubida = useClaveSubidaCronograma();
  const iglesiaActiva = useIglesia();
  // la casilla que se acaba de cambiar muestra si se guardo (gira → ✓)
  const [rolEditado, setRolEditado] = useState<RolId | null>(null);
  const avatarDe = useAvatarDe(); // foto o chibi de quien sirve
  // se redibuja si el pastor cambia los dias de culto
  useHorarios();
  const nombreIglesia = useNombreIglesiaSiVarias();
  const turnos = unirTurnos(turnosEditados);

  // "Copiar semana anterior": cada culto de esta semana que aun no pasa y
  // esta vacio toma los turnos del mismo dia de la semana mas reciente que
  // tenga (busca hasta 8 semanas atras)
  const copiables = semana
    .filter(
      (d) => diasDesdeHoy(d.key) >= 0 && !turnos.some((t) => t.fecha === d.key),
    )
    .map((d) => {
      for (let n = 1; n <= 8; n++) {
        const origen = masSemanas(d.key, -n);
        if (turnos.some((t) => t.fecha === origen))
          return { origen, destino: d.key, nombre: d.nombre };
      }
      return null;
    })
    .filter((c) => c !== null);
  const copiarSemana = () =>
    confirmar(
      "¿Copiar la semana anterior?",
      `Se llenarán ${copiables.map((c) => c.nombre).join(", ")} con los mismos hermanos y roles del culto anterior. A cada uno le llegará la notificación de su turno. Después puedes cambiar lo que quieras.`,
      "Copiar",
      () => {
        for (const c of copiables)
          copiarTurnos(
            c.origen,
            c.destino,
            horaCulto(c.origen),
            horaCulto(c.destino),
          );
      },
    );

  // Modo admin: asigna quien sirve en cada rol (solo cultos que no pasaron)
  const [editando, setEditando] = useState(false);
  const [rolAbierto, setRolAbierto] = useState<RolId | null>(null);
  // hora elegida antes de asignar persona (el rol aun no tiene turno)
  const [horaPendiente, setHoraPendiente] = useState<string | null>(null);
  const abrirRol = (rol: RolId) => {
    setHoraPendiente(null);
    setRolAbierto(rol);
  };
  const puedeEditar = usePuede("cronograma") && diasSel >= 0;
  const enEdicion = editando && puedeEditar;

  // Cada turno a su hora (o la del culto); por hora y luego por rol
  const hora = horaCulto(seleccionado);
  const roles = useRoles(); // las de la app + las que agrego la iglesia
  const ordenRoles = roles.lista;
  const [creandoCasilla, setCreandoCasilla] = useState(false);
  const [editandoHorarios, setEditandoHorarios] = useState(false);
  const horariosConfigurados = useHorariosConfigurados();
  // resumen de los cultos en la tarjeta ("Dom 11:00 · Mié 19:30")
  const misHorarios = useHorarios();
  const resumenHorarios = ordenarHorarios(misHorarios)
    .map((h) => `${diaCorto(h.dia)} ${h.hora}`)
    .join(" · ");
  // casilla recien creada: la vista baja hasta ella y queda resaltada
  const [recienCreada, setRecienCreada] = useState<RolId | null>(null);
  const lista = useRef<ScrollView>(null);
  const agendaY = useRef(0); // donde empieza la lista de casillas
  useEffect(() => {
    if (!recienCreada) return;
    // queda arriba de la lista: se sube hasta ahi (despues de dibujarla)
    const subir = setTimeout(
      () =>
        lista.current?.scrollTo({
          y: Math.max(0, agendaY.current - 10),
          animated: true,
        }),
      150,
    );
    const t = setTimeout(() => setRecienCreada(null), 2500);
    return () => {
      clearTimeout(subir);
      clearTimeout(t);
    };
  }, [recienCreada]);
  // al empezar a editar: arriba, para ver la ayuda y todas las casillas
  useEffect(() => {
    if (editando) lista.current?.scrollTo({ y: 0, animated: true });
  }, [editando]);
  const turnosDia = turnos
    .filter((t) => t.fecha === seleccionado)
    .sort(
      (a, b) =>
        (horaTurno(a) ?? "").localeCompare(horaTurno(b) ?? "") ||
        ordenRoles.indexOf(a.rol) - ordenRoles.indexOf(b.rol),
    );
  const turnoAbierto = turnosDia.find((t) => t.rol === rolAbierto);

  // Linea "Ahora" (solo hoy): antes del culto arriba, despues abajo
  const ahora = hoy.getHours() * 60 + hoy.getMinutes();
  const esHoy = seleccionado === HOY_KEY && turnosDia.length > 0;
  const primeraHora = turnosDia[0] ? horaTurno(turnosDia[0]) : hora;
  const yaComenzo = !!primeraHora && ahora >= aMinutos(primeraHora);

  // Panel desplegable: "abajo" = bajo el calendario, "arriba" = tope de la vista
  const [listo, setListo] = useState(false);
  const [altoLista, setAltoLista] = useState(0);
  const top = useSharedValue(0);
  const inicio = useSharedValue(0);
  const arriba = useSharedValue(0);
  const abajo = useSharedValue(0);

  const onFijoLayout = (e: LayoutChangeEvent) => {
    const alto = e.nativeEvent.layout.height;
    // si estaba abajo, lo acompaña cuando el calendario cambia de alto
    if (!listo || top.get() > arriba.get() + 1) {
      top.set(listo ? withSpring(alto, RESORTE) : alto);
    }
    abajo.set(alto);
    setListo(true);
  };

  const arrastre = Gesture.Pan()
    .onStart(() => {
      inicio.set(top.get());
    })
    .onUpdate((e) => {
      top.set(
        Math.min(
          abajo.get(),
          Math.max(arriba.get(), inicio.get() + e.translationY),
        ),
      );
    })
    .onEnd((e) => {
      const mitad = (arriba.get() + abajo.get()) / 2;
      const subir =
        e.velocityY < -500 || (e.velocityY <= 500 && top.get() < mitad);
      top.set(withSpring(subir ? arriba.get() : abajo.get(), RESORTE));
    });

  const alternarPanel = () => {
    const mitad = (arriba.get() + abajo.get()) / 2;
    top.set(
      withSpring(top.get() > mitad ? arriba.get() : abajo.get(), RESORTE),
    );
  };

  // Boton "atras" de Android: si la hoja de los roles esta subida (o
  // editando), baja a donde estaba (se ve el horario) en vez de salir
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const subida = top.get() < (arriba.get() + abajo.get()) / 2;
        if (!editando && !subida) return false; // ya esta abajo: sale
        if (editando) setEditando(false);
        top.set(withSpring(abajo.get(), RESORTE));
        return true;
      });
      return () => sub.remove();
    }, [editando, top, arriba, abajo]),
  );

  const panelStyle = useAnimatedStyle(() => ({ top: top.get() }));

  // la hora se escribe solo cuando cambia respecto al turno anterior
  const filaTurno = (t: Turno, mostrarHora: boolean) => {
    const rol = roles.de(t.rol);
    return (
      <View style={styles.fila}>
        <View style={styles.horas}>
          {mostrarHora && (
            <>
              {/* una linea que se achica: con letra grande "11:00"
                  se partia en "11:0 / 0" */}
              <Text
                style={styles.horaInicio}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {horaTurno(t)}
              </Text>
              <Text style={styles.horaFin} numberOfLines={1}>
                hrs
              </Text>
            </>
          )}
        </View>
        <View style={styles.bloqueFondo}>
          <View style={styles.bloque}>
            <View style={styles.bloqueIcono}>
              <Octicons name={rol.icon} size={16} color={TEXT} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.bloqueRol}>{rol.label.toUpperCase()}</Text>
              <View style={styles.personaFila}>
                <AvatarPersona
                  nombre={t.persona}
                  avatar={avatarDe(t.persona)}
                  tamano={20}
                />
                <Text style={styles.bloquePersona} numberOfLines={1}>
                  {t.persona}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // En modo admin: todos los roles, con o sin persona
  // la subida del dia que se esta viendo (para la casilla recien cambiada)
  const claveDia = iglesiaActiva?.id
    ? `dia:${iglesiaActiva.id}:${seleccionado}`
    : undefined;
  const subidaDia = useSubida(claveDia);

  const filaEditable = (rolId: RolId) => {
    const rol = roles.de(rolId);
    const guardandoEsta =
      rolId === rolEditado && subidaDia ? subidaDia.etapa : undefined;
    const turno = turnosDia.find((t) => t.rol === rolId);
    const persona = turno?.persona;
    const suHora = turno ? horaTurno(turno) : undefined;
    return (
      <Pressable
        key={rolId}
        onPress={() => abrirRol(rolId)}
        style={({ pressed }) => [
          styles.bloque,
          !persona && styles.bloqueVacio,
          pressed && styles.presionado,
        ]}
        accessibilityLabel={`${rol.label}: ${persona ?? "sin asignar"}`}
      >
        <View style={styles.bloqueIcono}>
          <Octicons name={rol.icon} size={16} color={TEXT} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.bloqueRol}>{rol.label.toUpperCase()}</Text>
          <Text
            style={[styles.bloquePersona, !persona && styles.sinAsignar]}
            numberOfLines={1}
          >
            {persona ?? "Sin asignar"}
          </Text>
        </View>
        {suHora && (
          <Text
            style={[styles.horaChip, suHora !== hora && styles.horaChipCambio]}
          >
            {suHora}
          </Text>
        )}
        {/* recien cambiada: se esta guardando, quedo guardada o fallo */}
        {guardandoEsta === "guardando" ? (
          <ActivityIndicator size="small" color={MUTED} />
        ) : guardandoEsta === "listo" ? (
          <Octicons name="check-circle-fill" size={16} color={VERDE_OK} />
        ) : guardandoEsta === "error" ? (
          <Octicons name="alert" size={15} color={PRIMARY} />
        ) : (
          <Octicons
            name={persona ? "pencil" : "plus"}
            size={14}
            color={MUTED}
          />
        )}
        {/* las casillas que agrego la iglesia se pueden borrar */}
        {roles.esNueva(rolId) && (
          <Pressable
            onPress={() =>
              confirmar(
                `¿Borrar "${rol.label}"?`,
                "Se quitará esta casilla de todos los cultos, con sus turnos asignados.",
                "Borrar",
                () => quitarRol(rolId),
              )
            }
            hitSlop={10}
            style={styles.borrar}
            accessibilityLabel={`Borrar casilla ${rol.label}`}
          >
            <Octicons name="trash" size={14} color={MUTED} />
          </Pressable>
        )}
      </Pressable>
    );
  };

  const lineaAhora = (
    <View style={styles.ahora}>
      <Text style={styles.ahoraTexto}>
        {pad(hoy.getHours())}:{pad(hoy.getMinutes())}
      </Text>
      <View style={styles.ahoraPunto} />
      <View style={styles.ahoraLinea} />
    </View>
  );

  return (
    <View style={styles.safe}>
      {/* Parte fija */}
      <View style={styles.fijo} onLayout={onFijoLayout}>
        {/* el admin ve si el cronograma termino de guardarse */}
        <EstadoSubida
          clave={claveSubida}
          textos={{
            guardando: "Guardando cronograma…",
            listo: "Cronograma guardado ✓",
            error: "No se guardó el cronograma",
          }}
        />
        {/* de que iglesia es este cronograma (si tiene varias) */}
        {!!nombreIglesia && (
          <View style={styles.deIglesia}>
            <Octicons name="location" size={12} color={MUTED} />
            <Text style={styles.deIglesiaTexto} numberOfLines={1}>
              Cronograma de {nombreIglesia}
            </Text>
          </View>
        )}
        <View style={styles.calendario}>
          <View style={styles.mesFila}>
            <Text style={styles.mesTitulo}>{titulo}</Text>
            <View style={styles.flechas}>
              <Pressable
                onPress={() => cambiarMes(-1)}
                hitSlop={8}
                style={styles.flecha}
                accessibilityLabel="Mes anterior"
              >
                <Octicons name="chevron-left" size={16} color={TEXT} />
              </Pressable>
              <Pressable
                onPress={() => cambiarMes(1)}
                hitSlop={8}
                style={styles.flecha}
                accessibilityLabel="Mes siguiente"
              >
                <Octicons name="chevron-right" size={16} color={TEXT} />
              </Pressable>
            </View>
          </View>

          <View style={styles.grid}>
            {DIAS_SEMANA.map((d, i) => (
              <Text key={i} style={[styles.celda, styles.diaSemana]}>
                {d}
              </Text>
            ))}

            {diasDelMes(mes.y, mes.m).map((dia, i) => {
              if (dia === null)
                return <View key={`v${i}`} style={styles.celda} />;

              const key = toKey(mes.y, mes.m, dia);
              const activo = key === seleccionado;
              const esHoy = key === HOY_KEY;
              const tieneTurnos = turnos.some((t) => t.fecha === key);
              const culto = esCulto(new Date(mes.y, mes.m, dia));

              return (
                <Pressable
                  key={key}
                  style={styles.celda}
                  onPress={() => setSeleccionado(siguienteCulto(key))}
                >
                  <View
                    style={[
                      styles.dia,
                      esHoy && styles.diaHoy,
                      activo && styles.diaActivo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.diaTexto,
                        !culto && styles.diaTextoApagado,
                        activo && styles.diaTextoActivo,
                      ]}
                    >
                      {dia}
                    </Text>
                  </View>
                  <View style={styles.puntoZona}>
                    {esHoy && !activo ? (
                      <Text style={styles.hoyEtiqueta}>HOY</Text>
                    ) : (
                      <View
                        style={[
                          styles.punto,
                          tieneTurnos && !activo && styles.puntoVisible,
                        ]}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Panel desplegable */}
      {listo && (
        <Animated.View style={[styles.panel, panelStyle]}>
          <GestureDetector gesture={arrastre}>
            <View style={styles.panelCabecera}>
              <Pressable
                onPress={alternarPanel}
                hitSlop={12}
                style={styles.asaZona}
                accessibilityLabel="Desplegar panel"
              >
                <View style={styles.asa} />
              </Pressable>

              {/* Semana que se esta viendo, con flechas para moverse */}
              <View style={styles.semanaFila}>
                <Pressable
                  onPress={() => cambiarSemana(-1)}
                  hitSlop={10}
                  style={styles.flecha}
                  accessibilityLabel="Semana anterior"
                >
                  <Octicons name="chevron-left" size={16} color={TEXT} />
                </Pressable>
                <Text style={styles.semanaTexto}>{queSemana}</Text>
                <Pressable
                  onPress={() => cambiarSemana(1)}
                  hitSlop={10}
                  style={styles.flecha}
                  accessibilityLabel="Semana siguiente"
                >
                  <Octicons name="chevron-right" size={16} color={TEXT} />
                </Pressable>
              </View>
              {/* Dias de culto de la semana */}
              <View style={styles.tabs}>
                {semana.map((d) => {
                  const activo = d.key === seleccionado;
                  const dias = diasDesdeHoy(d.key);
                  return (
                    <Pressable
                      key={d.key}
                      onPress={() => setSeleccionado(d.key)}
                      style={styles.tab}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activo }}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}
                        style={[
                          styles.tabTexto,
                          dias < 0 && styles.tabPasado,
                          activo && styles.tabActivo,
                        ]}
                      >
                        {diaAbreviado ? d.nombre.slice(0, 3) : d.nombre}{" "}
                        {d.numero}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.tabRelativo,
                          dias === 0 && styles.tabRelativoHoy,
                        ]}
                      >
                        {cancelacionDe(anuncios, d.key)
                          ? "Cancelado"
                          : dias < 0
                            ? "Ya pasó"
                            : relativo(d.key)}
                      </Text>
                      <View
                        style={[
                          styles.tabLinea,
                          activo && styles.tabLineaActiva,
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </GestureDetector>

          <ScrollView
            ref={lista}
            style={styles.flex}
            contentContainerStyle={[styles.content, { paddingBottom: espacio }]}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, h) => setAltoLista(h)}
          >
            <FondoCeldas alto={altoLista} />

            {/* Que dia se esta viendo y que dia es hoy (evita confusiones) */}
            <View style={styles.estado}>
              <View
                style={[
                  styles.estadoChip,
                  diasSel === 0 && styles.estadoChipHoy,
                ]}
              >
                <Text
                  style={[
                    styles.estadoChipTexto,
                    diasSel === 0 && styles.estadoChipTextoHoy,
                  ]}
                >
                  {diasSel < 0
                    ? "YA PASÓ"
                    : relativo(seleccionado).toUpperCase()}
                </Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.estadoDia}>
                  {capitalizar(fechaLarga(seleccionado))}
                </Text>
                <Text style={styles.estadoHoy}>
                  {diasSel === 0
                    ? "Este culto es hoy"
                    : `Hoy es ${fechaLarga(HOY_KEY)}`}
                </Text>
              </View>
              {puedeEditar && (
                <Pressable
                  onPress={() => {
                    // al editar, la hoja sube hasta arriba (mas espacio para
                    // las casillas); al terminar ("Listo") vuelve abajo.
                    // Al instante: sin animacion (el rebote molestaba)
                    const nuevo = !editando;
                    setEditando(nuevo);
                    top.set(nuevo ? arriba.get() : abajo.get());
                  }}
                  hitSlop={8}
                  style={[styles.editar, enEdicion && styles.editarActivo]}
                  accessibilityLabel={
                    enEdicion ? "Cerrar edición" : "Editar turnos"
                  }
                >
                  <Octicons
                    name={enEdicion ? "check" : "pencil"}
                    size={13}
                    color={enEdicion ? DARK_BG : TEXT}
                  />
                  <Text
                    style={[
                      styles.editarTexto,
                      enEdicion && styles.editarTextoActivo,
                    ]}
                  >
                    {enEdicion ? "Listo" : "Editar"}
                  </Text>
                </Pressable>
              )}
            </View>

            {/* culto cancelado: bien visible para todos */}
            {cancelacion && (
              <View style={styles.cancelado}>
                <View style={styles.canceladoIcono}>
                  <Octicons name="x-circle" size={18} color={PRIMARY} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.canceladoTitulo}>
                    {cancelacion.titulo || "Culto cancelado"}
                  </Text>
                  <Text style={styles.canceladoTexto}>
                    {cancelacion.descripcion || "Este día no habrá culto."}
                  </Text>
                  {puedeAnunciar && diasSel >= 0 && (
                    <Pressable
                      onPress={() =>
                        confirmar(
                          "¿Reactivar el culto?",
                          "Se quita el aviso de cancelado. No se envía una notificación nueva: si ya avisaste, cuéntales por el chat o con un anuncio.",
                          "Reactivar",
                          () => reactivarCulto(seleccionado),
                          false,
                        )
                      }
                      hitSlop={8}
                      style={styles.reactivar}
                      accessibilityLabel="Reactivar este culto"
                    >
                      <Octicons name="undo" size={13} color={TEXT} />
                      <Text style={styles.reactivarTexto}>
                        Reactivar culto
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}

            {enEdicion ? (
              <View
                style={styles.agenda}
                onLayout={(e) => {
                  agendaY.current = e.nativeEvent.layout.y;
                }}
              >
                {/* dentro de la hoja (arriba la tapa al editar): se guardo? */}
                <EstadoSubida
                  clave={claveDia}
                  textos={{
                    guardando: "Guardando cronograma…",
                    listo: "Cronograma guardado ✓",
                    error: "No se guardó el cronograma",
                  }}
                />
                {/* dias y horarios de culto de esta iglesia */}
                {/* bien visible: es lo primero que el pastor debe ajustar */}
                <Pressable
                  onPress={() => setEditandoHorarios(true)}
                  style={({ pressed }) => [
                    styles.horarios,
                    styles.horariosDestacado,
                    !horariosConfigurados && styles.horariosPendiente,
                    pressed && styles.presionado,
                  ]}
                  accessibilityLabel="Editar días y horarios de culto"
                >
                  <View style={styles.horariosIcono}>
                    <Octicons name="clock" size={18} color={PRIMARY} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.horariosTituloGrande}>
                      Días y horarios de culto
                    </Text>
                    <Text style={styles.horariosTexto} numberOfLines={2}>
                      {horariosConfigurados
                        ? resumenHorarios || "Sin cultos: agrega uno"
                        : "Aún no los configuras: estos son de ejemplo"}
                    </Text>
                  </View>
                  <View style={styles.horariosEditar}>
                    <Octicons name="pencil" size={13} color={DARK_BG} />
                    <Text style={styles.horariosEditarTexto}>Editar</Text>
                  </View>
                </Pressable>
                <Text style={styles.ayuda}>
                  Toca un rol para elegir quién sirve y a qué hora.
                </Text>
                {/* que no piense que debe "guardar": cada cambio ya se publica */}
                <View style={styles.alInstante}>
                  <Octicons name="check-circle" size={13} color={VERDE_OK} />
                  <Text style={styles.alInstanteTexto}>
                    Cada cambio se guarda solo y los hermanos lo ven al
                    instante.
                  </Text>
                </View>
                {copiables.length > 0 && (
                  <Pressable
                    onPress={copiarSemana}
                    style={({ pressed }) => [
                      styles.horarios,
                      pressed && styles.presionado,
                    ]}
                    accessibilityLabel="Copiar turnos de la semana anterior"
                  >
                    <Octicons name="copy" size={15} color={TEXT} />
                    <View style={styles.flex}>
                      <Text style={styles.horariosTitulo}>
                        Copiar la semana anterior
                      </Text>
                      <Text style={styles.horariosTexto}>
                        Llena {copiables.map((c) => c.nombre).join(", ")} con
                        los mismos turnos
                      </Text>
                    </View>
                    <Octicons name="chevron-right" size={16} color={MUTED} />
                  </Pressable>
                )}
                {ordenRoles.map((id) => (
                  <View
                    key={id}
                    style={id === recienCreada && styles.recienCreada}
                  >
                    {filaEditable(id)}
                  </View>
                ))}
                {/* Casilla nueva (ej: Devocional, Sonido, Niños) */}
                <Pressable
                  onPress={() => setCreandoCasilla(true)}
                  style={({ pressed }) => [
                    styles.nuevaCasilla,
                    pressed && styles.presionado,
                  ]}
                >
                  <Octicons name="plus" size={14} color={TEXT} />
                  <Text style={styles.nuevaCasillaTexto}>Agregar casilla</Text>
                </Pressable>
                {/* al final: que no se toque sin querer */}
                {puedeAnunciar && !cancelacion && (
                  <Pressable
                    onPress={() => setCancelando(true)}
                    style={({ pressed }) => [
                      styles.cancelarCulto,
                      pressed && styles.presionado,
                    ]}
                    accessibilityLabel="Cancelar este culto"
                  >
                    <Octicons name="x-circle" size={15} color={PRIMARY} />
                    <Text style={styles.cancelarCultoTexto}>
                      Cancelar este culto
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : turnosDia.length === 0 ? (
              <View style={styles.vacio}>
                <Octicons name="calendar" size={22} color={MUTED} />
                <Text style={styles.vacioTexto}>No hay turnos este día</Text>
                {puedeEditar && (
                  <Text style={styles.vacioAyuda}>
                    Toca Editar para armarlo. Con las flechas ‹ › puedes
                    preparar las próximas semanas.
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.agenda}>
                {esHoy && !yaComenzo && lineaAhora}
                {turnosDia.map((t, i) => (
                  <View key={t.id}>
                    {filaTurno(
                      t,
                      i === 0 || horaTurno(t) !== horaTurno(turnosDia[i - 1]),
                    )}
                  </View>
                ))}
                {esHoy && yaComenzo && lineaAhora}
              </View>
            )}
          </ScrollView>
        </Animated.View>
      )}

      <ModalCancelarCulto
        visible={cancelando}
        fecha={capitalizar(fechaLarga(seleccionado))}
        onCerrar={() => setCancelando(false)}
        onConfirmar={(motivo) => {
          // el nombre del culto de ese dia (ej: "Culto de oración"), si tiene
          const dia = new Date(`${seleccionado}T12:00:00`).getDay();
          const nombre = horariosActuales().find(
            (h) => h.dia === dia && h.nombre,
          )?.nombre;
          cancelarCulto(seleccionado, motivo, nombre);
          setCancelando(false);
        }}
      />
      <ModalAsignar
        rol={rolAbierto}
        fecha={capitalizar(fechaLarga(seleccionado))}
        actual={turnoAbierto?.persona}
        actualId={turnoAbierto?.personaId}
        hora={turnoAbierto ? horaTurno(turnoAbierto) : (horaPendiente ?? hora)}
        horaCulto={hora}
        onHora={(h) => {
          if (!rolAbierto) return;
          // ya tiene persona: se guarda al tiro; si no, al elegir a alguien
          if (turnoAbierto) {
            fijarHoraTurno(seleccionado, rolAbierto, h);
            setRolEditado(rolAbierto);
          } else setHoraPendiente(h);
        }}
        onElegir={(persona, personaId) => {
          if (rolAbierto) setRolEditado(rolAbierto);
          if (rolAbierto)
            asignarTurno(
              seleccionado,
              rolAbierto,
              persona,
              horaPendiente ?? undefined,
              personaId,
            );
          setRolAbierto(null);
        }}
        onCerrar={() => setRolAbierto(null)}
      />

      <ModalHorarios
        visible={editandoHorarios}
        onCerrar={() => setEditandoHorarios(false)}
      />

      <ModalNuevaCasilla
        visible={creandoCasilla}
        onCerrar={() => setCreandoCasilla(false)}
        onCreada={setRecienCreada}
      />
    </View>
  );
}

const HORA_LABEL_W = 44;
// verde de "guardado" (mas oscuro en fondo claro para que se lea)
const VERDE_OK = ES_CLARO ? "#1F8A5B" : "#34D59A";

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: DARK_BG,
  },
  flex: {
    flex: 1,
  },
  presionado: {
    opacity: 0.6,
  },
  fijo: {
    paddingHorizontal: PADDING,
    paddingTop: SPACING,
    paddingBottom: SPACING,
    gap: SPACING * 1.2,
  },
  content: {
    paddingHorizontal: PADDING,
    paddingTop: SPACING * 1.4,
    gap: SPACING * 2,
  },

  // Estado del dia seleccionado
  estado: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
    padding: SPACING * 1.2,
    borderRadius: 14,
    backgroundColor: DARK_BG,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  estadoChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: MUTED,
  },
  estadoChipHoy: {
    backgroundColor: TEXT,
    borderColor: TEXT,
  },
  estadoChipTexto: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: TEXT,
  },
  estadoChipTextoHoy: {
    color: DARK_BG,
  },
  estadoDia: {
    fontSize: 15,
    fontWeight: "600",
    color: TEXT,
  },
  estadoHoy: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },
  editar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
  },
  editarActivo: {
    backgroundColor: TEXT,
    borderColor: TEXT,
  },
  editarTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: TEXT,
  },
  editarTextoActivo: {
    color: DARK_BG,
  },
  ayuda: {
    fontSize: 12,
    color: MUTED,
  },

  // Panel
  panel: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: SURFACE,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: BORDER,
  },
  panelCabecera: {
    paddingHorizontal: PADDING,
    paddingTop: 8,
    paddingBottom: 0,
  },
  asaZona: {
    alignSelf: "center",
    paddingVertical: 4,
    paddingHorizontal: SPACING * 2,
  },
  asa: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: LINEA,
    marginBottom: 4,
  },
  fondo: {
    position: "absolute",
    top: 0,
    left: PADDING + HORA_LABEL_W + SPACING / 2,
    right: PADDING,
  },
  fondoVertical: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: LINEA,
  },
  fondoLinea: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    overflow: "hidden",
  },
  lineaSolida: {
    height: 1,
    backgroundColor: LINEA,
  },
  // truco: borde punteado completo recortado a 1px (iOS no dibuja un solo lado)
  lineaPunteada: {
    height: 2,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: LINEA,
  },

  // Calendario
  calendario: {
    padding: SPACING * 1.2,
    borderRadius: 20,
    backgroundColor: SURFACE,
    gap: 6,
  },
  mesFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  deIglesia: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: SPACING * 2,
    paddingBottom: SPACING / 2,
  },
  deIglesiaTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: MUTED,
  },
  alInstante: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: SPACING,
  },
  alInstanteTexto: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
  },
  personaFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  horarios: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
    padding: SPACING * 1.4,
    marginBottom: SPACING,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  horariosDestacado: {
    backgroundColor: SURFACE,
    borderColor: primarioAlfa(0.35),
  },
  horariosIcono: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: primarioAlfa(0.15),
  },
  horariosTituloGrande: {
    fontSize: 15,
    fontWeight: "700",
    color: TEXT,
  },
  horariosEditar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: TEXT,
  },
  horariosEditarTexto: {
    fontSize: 13,
    fontWeight: "700",
    color: DARK_BG,
  },
  horariosPendiente: {
    borderColor: PRIMARY,
    backgroundColor: primarioAlfa(0.08),
  },
  horariosTitulo: {
    fontSize: 14,
    fontWeight: "600",
    color: TEXT,
  },
  horariosTexto: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },
  recienCreada: {
    borderRadius: 14,
    backgroundColor: primarioAlfa(0.14),
  },
  mesTitulo: {
    fontSize: 16,
    fontWeight: "600",
    color: TEXT,
  },
  flechas: {
    flexDirection: "row",
    gap: SPACING,
  },
  flecha: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: BORDER,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  celda: {
    width: `${100 / 7}%`,
    alignItems: "center",
    paddingVertical: 1,
  },
  diaSemana: {
    fontSize: 11,
    color: MUTED,
    textAlign: "center",
    paddingBottom: 4,
  },
  dia: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  diaHoy: {
    borderWidth: 1.5,
    borderColor: MUTED,
  },
  diaActivo: {
    backgroundColor: TEXT,
    borderColor: TEXT,
  },
  diaTexto: {
    fontSize: 13,
    color: TEXT,
  },
  diaTextoApagado: {
    color: RADIO_BORDE,
  },
  diaTextoActivo: {
    fontWeight: "700",
    color: DARK_BG,
  },
  puntoZona: {
    height: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  punto: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  hoyEtiqueta: {
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: TEXT,
  },
  puntoVisible: {
    backgroundColor: MUTED,
  },

  // Semana que se ve (con flechas)
  semanaFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING * 2,
    paddingBottom: SPACING,
  },
  semanaTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: TEXT,
  },

  // Tabs de dias de culto
  tabs: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingTop: 4,
    paddingHorizontal: 2,
  },
  tabTexto: {
    fontSize: 14,
    fontWeight: "500",
    color: MUTED,
  },
  tabPasado: {
    color: PLACEHOLDER,
  },
  tabRelativo: {
    fontSize: 11,
    color: MUTED,
    marginTop: 2,
    paddingBottom: SPACING,
  },
  tabRelativoHoy: {
    color: TEXT,
    fontWeight: "700",
  },
  tabActivo: {
    fontWeight: "700",
    color: TEXT,
  },
  tabLinea: {
    alignSelf: "stretch",
    marginHorizontal: SPACING,
    height: 2,
    borderRadius: 1,
  },
  tabLineaActiva: {
    backgroundColor: TEXT,
  },

  // Agenda
  agenda: {
    gap: SPACING,
  },
  fila: {
    flexDirection: "row",
    gap: SPACING,
  },
  horas: {
    width: HORA_LABEL_W,
    paddingTop: SPACING,
  },
  horaInicio: {
    fontSize: 13,
    fontWeight: "600",
    color: TEXT,
  },
  horaFin: {
    fontSize: 11,
    color: MUTED,
    marginTop: 2,
  },
  bloqueFondo: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: SURFACE,
  },
  bloque: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
    paddingHorizontal: SPACING * 1.2,
    paddingVertical: SPACING * 1.2,
    borderRadius: 14,
    backgroundColor: ELEVADO,
    borderWidth: 1,
    borderColor: LINEA,
  },
  bloqueVacio: {
    backgroundColor: "transparent",
    borderStyle: "dashed",
  },
  borrar: {
    paddingLeft: SPACING / 2,
  },
  nuevaCasilla: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: BORDER,
  },
  nuevaCasillaTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: TEXT,
  },
  horaChip: {
    fontSize: 12,
    fontWeight: "600",
    color: MUTED,
  },
  horaChipCambio: {
    color: TEXT,
  },
  sinAsignar: {
    color: MUTED,
    fontWeight: "500",
  },
  bloqueIcono: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ELEVADO,
  },
  bloqueRol: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: MUTED,
  },
  bloquePersona: {
    fontSize: 15,
    fontWeight: "600",
    color: TEXT,
    marginTop: 2,
  },
  ahora: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: SPACING,
  },
  ahoraTexto: {
    width: HORA_LABEL_W + SPACING - 4,
    fontSize: 11,
    fontWeight: "700",
    color: TEXT,
  },
  ahoraPunto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: TEXT,
  },
  ahoraLinea: {
    flex: 1,
    height: 1.5,
    backgroundColor: TEXT,
  },

  cancelado: {
    flexDirection: "row",
    gap: SPACING * 1.2,
    padding: SPACING * 1.4,
    marginBottom: SPACING,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: primarioAlfa(0.45),
    backgroundColor: primarioAlfa(0.1),
  },
  canceladoIcono: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: primarioAlfa(0.16),
  },
  canceladoTitulo: {
    fontFamily: FUENTE.semibold,
    fontSize: 16,
    color: TEXT,
  },
  canceladoTexto: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
    color: MUTED,
  },
  reactivar: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: SPACING,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: SURFACE,
  },
  reactivarTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: TEXT,
  },
  cancelarCulto: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 50,
    marginTop: SPACING,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: primarioAlfa(0.45),
  },
  cancelarCultoTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: PRIMARY,
  },
  vacio: {
    backgroundColor: SURFACE,
    alignItems: "center",
    gap: 8,
    paddingVertical: SPACING * 3,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: BORDER,
  },
  vacioTexto: {
    fontSize: 13,
    color: MUTED,
  },
  vacioAyuda: {
    fontSize: 12,
    color: MUTED,
    textAlign: "center",
    paddingHorizontal: SPACING * 3,
  },
});

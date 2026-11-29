import { USUARIO } from "@/assets/data/perfilMocks";
import {
  BORDER,
  DARK_BG,
  FUENTE,
  HOME_PADDING as PADDING,
  MUTED,
  PRIMARY,
  SERIF,
  SPACING,
  SURFACE,
  TEXT,
} from "@/constants/constans";
import ModalFormAnuncio from "@/screens/(tab)/components/ModalFormAnuncio";
import ModalFormPredicacion from "@/screens/predicacion/ModalFormPredicacion";
import ModalIglesia from "@/screens/(tab)/components/ModalIglesia";
import ModalNuevaSala from "@/screens/(tab)/components/ModalNuevaSala";
import {
  asegurarCodigo,
  refrescarCodigos,
  generarCodigo,
  useEstudios,
  useGrupos,
  useIglesia,
  useMiembros,
  usePuede,
  useRoles,
  useTotalSalas,
} from "@/store/estudios";
import { IconName } from "@/types/typesCronogramas";
import { GrupoId } from "@/types/typesComunidad";
import { proximoCulto } from "@/utils/cultos";
import {
  codigoVisible,
  enlaceDeCodigo,
  mensajeInvitacion,
} from "@/utils/invitacion";
import { estadoPeticion } from "@/utils/peticiones";
import { unirTurnos } from "@/utils/turnos";
import Octicons from "@expo/vector-icons/Octicons";
import * as Clipboard from "expo-clipboard";
import { Href, router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import HojaCompartir from "./HojaCompartir";
import HojaDenuncias from "./HojaDenuncias";
import HojaMiembros from "./HojaMiembros";
import { cargarDenuncias, useDenuncias } from "@/store/moderacion";

const pad = (n: number) => String(n).padStart(2, "0");
const aKey = (f: Date) =>
  `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`;

// Panel de administracion en el Perfil.
// Pastor: todo (resumen, invitar, roles, salas, ubicacion).
// Secretario/a (u otro rol con permisos): solo cronograma y anuncios
export default function PanelAdmin({ esPastor }: { esPastor: boolean }) {
  const {
    codigos,
    turnosEditados,
    publicaciones,
    revisiones,
    anuncios,
    nombre,
  } = useEstudios(
    "codigos",
    "turnosEditados",
    "publicaciones",
    "revisiones",
    "anuncios",
    "nombre",
  );
  // anuncio nuevo directo desde el perfil
  const [escribiendo, setEscribiendo] = useState(false);
  const [predicando, setPredicando] = useState(false);
  const grupos = useGrupos();
  const iglesia = useIglesia();
  const miembros = useMiembros();
  const puedeCronograma = usePuede("cronograma");
  const puedeAnuncios = usePuede("anuncios");
  const puedeRoles = usePuede("roles"); // pastor o secretaria
  const roles = useRoles();
  const totalSalas = useTotalSalas();
  const [creandoSala, setCreandoSala] = useState(false);
  const [ubicando, setUbicando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [viendoMiembros, setViendoMiembros] = useState(false);
  // denuncias de mensajes (solo el pastor las revisa)
  const [viendoDenuncias, setViendoDenuncias] = useState(false);
  const denuncias = useDenuncias();
  const pendientes = new Set(denuncias.map((d) => `${d.tipo}:${d.refId}`))
    .size;
  useEffect(() => {
    if (esPastor) cargarDenuncias(iglesia?.id);
  }, [esPastor, iglesia?.id]);

  // los codigos de verdad son los del servidor (renovados en otro telefono)
  useEffect(() => {
    if (esPastor) refrescarCodigos();
  }, [esPastor, iglesia?.id]);

  // el pastor siempre tiene un codigo de la iglesia listo para compartir
  useEffect(() => {
    if (esPastor && !codigos.general) asegurarCodigo("general");
    // iglesia?.id: una iglesia antigua recibe su id del servidor despues
  }, [esPastor, codigos.general, iglesia?.id]);

  // el aviso "Copiado" se va solo
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 1600);
    return () => clearTimeout(t);
  }, [copiado]);

  // Resumen
  const culto = proximoCulto();
  const diaCulto = culto ? aKey(culto.fecha) : "";
  // roles del cronograma que ya tienen a alguien en el PROXIMO culto
  // (cada rol cuenta una vez, y solo si tiene una persona escrita)
  const conPersona = new Set(
    unirTurnos(turnosEditados)
      .filter((t) => t.fecha === diaCulto && t.persona.trim())
      .map((t) => t.rol),
  );
  // los roles son una referencia (no todos se llenan): se muestra cuantos
  // turnos YA tienen a alguien en el proximo culto
  const asignados = culto
    ? roles.lista.filter((r) => conPersona.has(r)).length
    : 0;
  const porAprobar = [...publicaciones].filter(
    (p) => estadoPeticion(p, revisiones) === "pendiente",
  ).length;
  const hoyKey = aKey(new Date());
  const proximosAnuncios = anuncios.filter((a) => a.fecha >= hoyKey).length;

  const resumen: {
    valor: number;
    label: string;
    icono: IconName;
    alerta?: boolean;
    onPress?: () => void;
  }[] = [
    ...(esPastor
      ? [
          {
            valor: miembros.length,
            label: "Miembros",
            icono: "people" as IconName,
            onPress: () => setViendoMiembros(true),
          },
          {
            valor: totalSalas, // de todas sus iglesias
            label: "Salas",
            icono: "comment-discussion" as IconName,
            onPress: () => router.push("/gestion/salas" as Href),
          },
          {
            valor: porAprobar,
            label: "Por aprobar",
            icono: "inbox" as IconName,
            alerta: porAprobar > 0,
            onPress: () => router.push("/gestion/salas" as Href),
          },
        ]
      : []),
    ...(puedeCronograma
      ? [
          {
            valor: asignados,
            // de que culto: "Turnos · Domingo"
            label: culto ? `Turnos · ${culto.cuando}` : "Turnos",
            icono: "calendar" as IconName,
            onPress: () => router.push("/gestion/cronograma" as Href),
          },
        ]
      : []),
    ...(puedeAnuncios
      ? [
          {
            valor: proximosAnuncios,
            label: "Anuncios próximos",
            icono: "megaphone" as IconName,
            onPress: () => router.push("/gestion/anuncios" as Href),
          },
        ]
      : []),
  ];

  const acciones: { label: string; icono: IconName; onPress: () => void }[] = [
    ...(puedeCronograma
      ? [
          {
            label: "Cronograma",
            icono: "calendar" as IconName,
            onPress: () => router.push("/gestion/cronograma" as Href),
          },
        ]
      : []),
    ...(puedeAnuncios
      ? [
          {
            label: "Nuevo anuncio",
            icono: "pencil" as IconName,
            onPress: () => setEscribiendo(true),
          },
        ]
      : []),
    ...(puedeRoles
      ? [
          {
            label: "Roles y permisos",
            icono: "shield-check" as IconName,
            onPress: () => router.push("/permisos" as Href),
          },
        ]
      : []),
    ...(esPastor
      ? [
          {
            label: "Salas",
            icono: "comment-discussion" as IconName,
            onPress: () => router.push("/gestion/salas" as Href),
          },
          {
            label: "Ubicación",
            icono: "location" as IconName,
            onPress: () => setUbicando(true),
          },
          {
            label: pendientes ? `Denuncias (${pendientes})` : "Denuncias",
            icono: "report" as IconName,
            onPress: () => setViendoDenuncias(true),
          },
        ]
      : []),
  ];

  const general = codigos.general;
  // al tocar Compartir: elegir entre el codigo (mensaje) o la imagen del QR
  const [compartiendo, setCompartiendo] = useState<{
    codigo: string;
    sala?: string;
  } | null>(null);
  const compartir = (codigo: string, sala?: string) =>
    setCompartiendo({ codigo, sala });
  const mensajeDe = (codigo: string, sala?: string) =>
    mensajeInvitacion(iglesia?.sede ?? "nuestra iglesia", codigo, sala);

  return (
    <View style={styles.panel}>
      {viendoMiembros && (
        <HojaMiembros onCerrar={() => setViendoMiembros(false)} />
      )}
      {viendoDenuncias && (
        <HojaDenuncias
          iglesiaId={iglesia?.id}
          onCerrar={() => setViendoDenuncias(false)}
        />
      )}
      {compartiendo && (
        <HojaCompartir
          codigo={compartiendo.codigo}
          mensaje={mensajeDe(compartiendo.codigo, compartiendo.sala)}
          titulo={`${iglesia?.sede ?? "Tu iglesia"}${compartiendo.sala ? ` · sala ${compartiendo.sala}` : ""}`}
          iglesia={iglesia?.sede ?? "nuestra iglesia"}
          sala={compartiendo.sala}
          onCerrar={() => setCompartiendo(null)}
        />
      )}
      <View style={styles.cabecera}>
        <Text style={styles.eyebrow}>PANEL DE ADMINISTRACIÓN</Text>
        <Text style={styles.titulo}>
          {esPastor ? "Tu " : "Lo que "}
          <Text style={styles.cursiva}>
            {esPastor ? "iglesia" : "administras"}
          </Text>
        </Text>
      </View>

      {/* Resumen */}
      {/* Resumen: solo para mirar (lo que se edita esta en ADMINISTRAR) */}
      <View style={styles.resumenCaja}>
        <Text style={styles.seccion}>RESUMEN</Text>
        <View style={styles.resumen}>
          {resumen.map((r, k) => (
            <View
              key={r.label}
              style={[styles.dato, k % 3 !== 0 && styles.datoLinea]}
            >
              <View style={styles.datoFila}>
                <Text style={[styles.datoValor, r.alerta && styles.datoAlerta]}>
                  {r.valor}
                </Text>
                {r.alerta && <View style={styles.punto} />}
              </View>
              <Text style={styles.datoLabel} numberOfLines={1}>
                {r.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Invitar (solo pastor) */}
      {esPastor && general && (
        <View style={styles.invitar}>
          <View style={styles.invitarFila}>
            <View style={styles.flex}>
              <Text style={styles.invitarEtiqueta}>CÓDIGO DE LA IGLESIA</Text>
              <Text style={styles.codigo}>{codigoVisible(general.codigo)}</Text>
              <Text style={styles.usos}>
                {general.usos === 0
                  ? "Nadie se ha unido aún"
                  : `${general.usos} ${general.usos === 1 ? "persona se unió" : "personas se unieron"}`}
              </Text>
            </View>
            {/* QR para mostrar en el culto */}
            <View style={styles.qr}>
              <QRCode
                value={enlaceDeCodigo(general.codigo)}
                size={96}
                color="#121212"
                backgroundColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.invitarBotones}>
            <Pressable
              onPress={() => compartir(general.codigo)}
              style={({ pressed }) => [
                styles.botonPrincipal,
                pressed && styles.presionado,
              ]}
            >
              <Octicons name="share-android" size={14} color={DARK_BG} />
              <Text style={styles.botonPrincipalTexto}>Compartir</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await Clipboard.setStringAsync(codigoVisible(general.codigo));
                setCopiado(true);
              }}
              style={({ pressed }) => [
                styles.botonSecundario,
                pressed && styles.presionado,
              ]}
              accessibilityLabel="Copiar código"
            >
              <Octicons
                name={copiado ? "check" : "copy"}
                size={14}
                color={TEXT}
              />
            </Pressable>
            <Pressable
              onPress={() => generarCodigo("general")}
              style={({ pressed }) => [
                styles.botonSecundario,
                pressed && styles.presionado,
              ]}
              accessibilityLabel="Generar código nuevo"
            >
              <Octicons name="sync" size={14} color={TEXT} />
            </Pressable>
          </View>
          <Text style={styles.nota}>
            Generar uno nuevo anula el anterior (por si se compartió de más).
          </Text>

          {/* Codigos de cada sala: unen a la iglesia y a esa sala */}
          <Text style={[styles.invitarEtiqueta, styles.salasTitulo]}>
            CÓDIGOS POR SALA
          </Text>
          {grupos
            .filter((g) => g.id !== "general")
            .map((g) => (
              <FilaCodigo
                key={g.id}
                grupo={g.id}
                nombre={g.label}
                icono={g.icono}
                tono={g.tono}
                codigo={codigos[g.id]?.codigo}
                usos={codigos[g.id]?.usos ?? 0}
                onCompartir={(c) => compartir(c, g.label)}
              />
            ))}
        </View>
      )}

      {/* Accesos rapidos: aqui se edita */}
      <Text style={styles.seccion}>ADMINISTRAR</Text>
      <View style={styles.acciones}>
        {acciones.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            style={({ pressed }) => [
              styles.accion,
              pressed && styles.presionado,
            ]}
          >
            <View style={styles.accionIcono}>
              <Octicons name={a.icono} size={18} color={TEXT} />
            </View>
            <Text style={styles.accionTexto}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      <ModalNuevaSala
        visible={creandoSala}
        onCerrar={() => setCreandoSala(false)}
      />
      <ModalIglesia visible={ubicando} onCerrar={() => setUbicando(false)} />
      {predicando && (
        <ModalFormPredicacion
          predicador={nombre ?? USUARIO.nombre}
          onCerrar={() => setPredicando(false)}
        />
      )}
      {escribiendo && (
        <ModalFormAnuncio
          autor={nombre ?? USUARIO.nombre}
          onCerrar={() => setEscribiendo(false)}
        />
      )}
    </View>
  );
}

// Una sala con su codigo (o el boton para crearlo)
function FilaCodigo({
  grupo,
  nombre,
  icono,
  tono,
  codigo,
  usos,
  onCompartir,
}: {
  grupo: GrupoId;
  nombre: string;
  icono: IconName;
  tono?: string;
  codigo?: string;
  usos: number;
  onCompartir: (codigo: string) => void;
}) {
  return (
    <View style={styles.sala}>
      <Octicons name={icono} size={14} color={tono ?? TEXT} />
      <View style={styles.flex}>
        <Text style={styles.salaNombre}>{nombre}</Text>
        {codigo && (
          <Text style={styles.salaCodigo}>
            {codigoVisible(codigo)} · {usos} {usos === 1 ? "uso" : "usos"}
          </Text>
        )}
      </View>
      {codigo ? (
        <>
          <Pressable
            onPress={() => generarCodigo(grupo)}
            hitSlop={8}
            accessibilityLabel={`Nuevo código para ${nombre}`}
          >
            <Octicons name="sync" size={14} color={MUTED} />
          </Pressable>
          <Pressable
            onPress={() => onCompartir(codigo)}
            hitSlop={8}
            accessibilityLabel={`Compartir código de ${nombre}`}
          >
            <Octicons name="share-android" size={14} color={TEXT} />
          </Pressable>
        </>
      ) : (
        <Pressable
          onPress={() => asegurarCodigo(grupo)}
          style={({ pressed }) => [styles.crear, pressed && styles.presionado]}
        >
          <Text style={styles.crearTexto}>Crear código</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  presionado: {
    opacity: 0.6,
  },
  panel: {
    marginHorizontal: PADDING,
    gap: SPACING * 1.4,
  },
  cabecera: {
    gap: 2,
  },
  eyebrow: {
    fontFamily: FUENTE.semibold,
    fontSize: 11,
    letterSpacing: 1.6,
    color: PRIMARY,
  },
  titulo: {
    fontFamily: SERIF,
    fontSize: 28,
    color: TEXT,
  },
  cursiva: {
    fontStyle: "italic",
  },

  // Resumen
  seccion: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: MUTED,
    marginBottom: -SPACING / 2,
  },
  // resumen: una sola franja plana (no parecen botones)
  resumenCaja: {
    gap: SPACING,
  },
  resumen: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: SPACING * 1.2,
    paddingVertical: SPACING * 1.2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  dato: {
    width: "33.33%",
    paddingHorizontal: SPACING,
    gap: 2,
  },
  datoLinea: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: BORDER,
  },
  datoFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  punto: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: PRIMARY,
  },
  datoValor: {
    fontFamily: SERIF,
    fontSize: 24,
    color: TEXT,
  },
  datoAlerta: {
    color: PRIMARY,
  },
  datoLabel: {
    fontSize: 11,
    color: MUTED,
  },

  // Invitar
  invitar: {
    gap: SPACING,
    padding: SPACING * 1.6,
    borderRadius: 20,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  invitarFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.4,
  },
  invitarEtiqueta: {
    fontFamily: FUENTE.semibold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: MUTED,
  },
  codigo: {
    fontFamily: FUENTE.semibold,
    fontSize: 26,
    letterSpacing: 2,
    color: TEXT,
    marginTop: 4,
  },
  usos: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },
  qr: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  invitarBotones: {
    flexDirection: "row",
    gap: SPACING,
    marginTop: 4,
  },
  botonPrincipal: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 14,
    backgroundColor: TEXT,
  },
  botonPrincipalTexto: {
    fontFamily: FUENTE.semibold,
    fontSize: 14,
    color: DARK_BG,
  },
  botonSecundario: {
    width: 44,
    minHeight: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: BORDER,
  },
  nota: {
    fontSize: 11,
    color: MUTED,
  },
  salasTitulo: {
    marginTop: SPACING,
  },
  sala: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
    paddingVertical: SPACING / 2,
  },
  salaNombre: {
    fontFamily: FUENTE.medium,
    fontSize: 14,
    color: TEXT,
  },
  salaCodigo: {
    fontSize: 11,
    color: MUTED,
    marginTop: 1,
  },
  crear: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
  },
  crearTexto: {
    fontSize: 11,
    fontWeight: "600",
    color: TEXT,
  },

  // Accesos rapidos
  acciones: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING,
  },
  accion: {
    flexGrow: 1,
    flexBasis: "30%",
    alignItems: "center",
    gap: 8,
    paddingVertical: SPACING * 1.4,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  accionIcono: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: SURFACE,
  },
  accionTexto: {
    fontFamily: FUENTE.medium,
    fontSize: 12,
    color: TEXT,
    textAlign: "center",
  },
});

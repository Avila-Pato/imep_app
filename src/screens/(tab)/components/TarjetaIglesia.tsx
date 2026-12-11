import {
  HOME_CARD_W as ANCHO,
  BORDER,
  MUTED,
  PRIMARY,
  SURFACE,
  SPACING,
  TEXT,
  ELEVADO,
} from "@/constants/constans";
import { ubicacionActual } from "@/services/direcciones";
import {
  actualizarIglesia,
  elegirIglesia,
  esActiva,
  useEsPastor,
  useIglesia,
  useEstudios,
  useIglesias,
} from "@/store/estudios";
import { cancelacionDe, fechaKey, proximoCulto } from "@/utils/cultos";
import { abrirComoLlegar } from "@/utils/mapa";
import Octicons from "@expo/vector-icons/Octicons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapaIglesia from "./MapaIglesia";
import ModalIglesia from "./ModalIglesia";
import SinIglesia from "./SinIglesia";

const ALTO = 190;

// Arriba de Anuncios: el mapa de la iglesia con el proximo culto encima.
// Sin iglesia: el pastor la ubica y el hermano se une con su invitacion
export default function TarjetaIglesia() {
  const iglesia = useIglesia();
  const iglesias = useIglesias();
  const esPastor = useEsPastor();
  const [editando, setEditando] = useState(false);
  const [agregando, setAgregando] = useState(false);
  const culto = proximoCulto();
  // el proximo culto se cancelo: se dice en la ficha (con el motivo)
  const { anuncios } = useEstudios("anuncios");
  const cancelado = culto
    ? cancelacionDe(anuncios, fechaKey(culto.fecha))
    : undefined;

  if (!iglesia) {
    return (
      <>
        <SinIglesia
          esPastor={esPastor}
          alto={ALTO + 40}
          onAgregar={() => setEditando(true)}
        />
        <ModalIglesia visible={editando} onCerrar={() => setEditando(false)} />
      </>
    );
  }

  const invitar = () =>
    Share.share({
      message: `Te invito a ${iglesia.sede}${
        culto
          ? ` · ${culto.horario.nombre ?? "Culto"} ${culto.cuando.toLowerCase()} a las ${culto.horario.hora}`
          : ""
      }${iglesia.direccion ? `\n${iglesia.direccion}` : ""}`,
    });

  // el pastor la creo sin ubicacion ("la agrego despues")
  const conUbicacion = iglesia.lat != null && iglesia.lng != null;

  return (
    <View style={styles.bloque}>
      {/* elige que iglesia ver (anuncios, cronograma, salas...);
          el pastor tambien suma otra */}
      {(esPastor || iglesias.length > 1) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {iglesias.map((i) => {
            const activa = esActiva(i, iglesia);
            return (
              <Pressable
                key={i.id ?? `${i.sede}-${i.lat}-${i.lng}`}
                onPress={() => elegirIglesia(i)}
                style={({ pressed }) => [
                  styles.chip,
                  activa && styles.chipActivo,
                  pressed && styles.presionado,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: activa }}
              >
                <Text
                  style={[styles.chipTexto, activa && styles.chipTextoActivo]}
                  numberOfLines={1}
                >
                  {i.sede}
                </Text>
              </Pressable>
            );
          })}
          {esPastor && (
            <Pressable
              onPress={() => setAgregando(true)}
              style={({ pressed }) => [
                styles.chip,
                pressed && styles.presionado,
              ]}
              accessibilityLabel="Agregar otra iglesia"
            >
              <Octicons name="plus" size={12} color={MUTED} />
            </Pressable>
          )}
        </ScrollView>
      )}
      <View style={styles.tarjeta}>
        {conUbicacion ? (
          <MapaIglesia
            lat={iglesia.lat!}
            lng={iglesia.lng!}
            ancho={ANCHO}
            alto={ALTO}
            etiqueta={iglesia.sede}
            focoY={0.56}
            logo={iglesia.logo || undefined}
          />
        ) : (
          <SinUbicacion
            esPastor={esPastor}
            conCulto={!!culto}
            onElegir={() => setEditando(true)}
            onUbicar={async () => {
              const l = await ubicacionActual();
              if (!l) return false;
              if (iglesia.id) {
                actualizarIglesia(iglesia.id, {
                  ...iglesia,
                  direccion: l.direccion,
                  lat: l.lat,
                  lng: l.lng,
                });
              }
              return true;
            }}
          />
        )}

        {/* Arriba: cambiar ubicacion (pastor) y botones */}
        <View style={styles.arriba}>
          {esPastor ? (
            <Pressable
              onPress={() => setEditando(true)}
              hitSlop={8}
              // con texto: solo el lapiz pasaba desapercibido
              style={({ pressed }) => [
                styles.editar,
                pressed && styles.presionado,
              ]}
              accessibilityLabel="Editar la iglesia y su ubicación"
            >
              {/* blanco fijo: va sobre el mapa con fondo oscuro (tambien en modo claro) */}
              <Octicons name="pencil" size={12} color="#FFFFFF" />
              <Text style={styles.editarTexto}>Editar</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <View style={styles.botones}>
            <Pressable
              onPress={invitar}
              hitSlop={8}
              style={({ pressed }) => [
                styles.redondo,
                pressed && styles.presionado,
              ]}
              accessibilityLabel="Invitar a alguien"
            >
              <Octicons name="share-android" size={13} color={TEXT} />
            </Pressable>
            {conUbicacion && (
              <Pressable
                onPress={() =>
                  abrirComoLlegar(iglesia.lat!, iglesia.lng!, iglesia.direccion)
                }
                style={({ pressed }) => [
                  styles.llegar,
                  pressed && styles.presionado,
                ]}
              >
                <Octicons name="arrow-up-right" size={12} color="#FFFFFF" />
                <Text style={styles.llegarTexto}>Cómo llegar</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Abajo: el proximo culto */}
        {culto && (
          <View style={styles.ficha}>
            <Text
              style={[styles.fichaHora, !!cancelado && styles.fichaTachada]}
            >
              {culto.horario.hora}
            </Text>
            <View style={styles.flex}>
              <Text style={styles.fichaEtiqueta}>
                {cancelado ? "CANCELADO" : "PRÓXIMO CULTO"} ·{" "}
                {culto.cuando.toUpperCase()}
              </Text>
              <Text style={styles.fichaLugar} numberOfLines={1}>
                {/* el nombre del culto, o de que iglesia es (no "Templo principal") */}
                {cancelado
                  ? cancelado.titulo || "Culto cancelado" // el motivo va en el anuncio
                  : (culto.horario.nombre ?? `Culto en ${iglesia.sede}`)}
              </Text>
            </View>
          </View>
        )}
      </View>
      <ModalIglesia visible={editando} onCerrar={() => setEditando(false)} />
      <ModalIglesia
        nueva
        visible={agregando}
        onCerrar={() => setAgregando(false)}
      />
    </View>
  );
}

// En lugar del mapa, mientras la iglesia no tiene ubicacion. El pastor la
// pone con un toque cuando esta en el templo (o la elige en el mapa)
function SinUbicacion({
  esPastor,
  conCulto,
  onElegir,
  onUbicar,
}: {
  esPastor: boolean;
  conCulto: boolean; // abajo va la ficha del proximo culto
  onElegir: () => void;
  onUbicar: () => Promise<boolean>; // false = no dio permiso
}) {
  const [estado, setEstado] = useState<
    "listo" | "buscando" | "sin-permiso" | "error"
  >("listo");
  const ubicar = async () => {
    setEstado("buscando");
    try {
      setEstado((await onUbicar()) ? "listo" : "sin-permiso");
    } catch {
      setEstado("error");
    }
  };
  return (
    <View style={[styles.sinUbicacion, conCulto && styles.sinUbicacionCulto]}>
      <Octicons name="location" size={18} color={MUTED} />
      <Text style={styles.sinUbicacionTitulo}>
        {esPastor
          ? "Agrega la ubicación de tu iglesia"
          : "Tu iglesia aún no tiene ubicación"}
      </Text>
      {esPastor ? (
        <>
          <Text style={styles.sinUbicacionTexto} numberOfLines={2}>
            {estado === "sin-permiso"
              ? "Sin permiso de ubicación: actívalo en los ajustes o elígela en el mapa."
              : estado === "error"
                ? "No se pudo obtener la ubicación. Revisa tu conexión."
                : "¿Estás en la iglesia? Usa tu ubicación actual."}
          </Text>
          <View style={styles.sinUbicacionBotones}>
            <Pressable
              onPress={ubicar}
              disabled={estado === "buscando"}
              style={({ pressed }) => [
                styles.ubicarBoton,
                pressed && styles.presionado,
              ]}
            >
              {estado === "buscando" ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Octicons name="location" size={12} color="#FFFFFF" />
              )}
              <Text style={styles.llegarTexto}>Usar mi ubicación</Text>
            </Pressable>
            <Pressable
              onPress={onElegir}
              hitSlop={6}
              style={({ pressed }) => pressed && styles.presionado}
            >
              <Text style={styles.elegirTexto}>Elegir en el mapa</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Text style={styles.sinUbicacionTexto} numberOfLines={2}>
          Cuando tu pastor la agregue, aquí verás el mapa y «Cómo llegar».
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sinUbicacion: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: SPACING * 2,
    paddingTop: SPACING * 3, // bajo los botones de arriba
  },
  sinUbicacionCulto: {
    justifyContent: "flex-start",
    paddingTop: SPACING * 1.4,
    paddingBottom: 80, // sobre la ficha del proximo culto
  },
  sinUbicacionTitulo: {
    fontSize: 14,
    fontWeight: "600",
    color: TEXT,
    textAlign: "center",
  },
  sinUbicacionTexto: {
    fontSize: 12,
    color: MUTED,
    textAlign: "center",
  },
  sinUbicacionBotones: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.6,
    marginTop: 4,
  },
  ubicarBoton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: PRIMARY,
  },
  elegirTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: TEXT,
    textDecorationLine: "underline",
  },

  fichaTachada: {
    textDecorationLine: "line-through",
    opacity: 0.5,
  },
  bloque: {
    gap: SPACING,
  },
  chips: {
    gap: 6,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 32,
    maxWidth: 180,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  chipActivo: {
    backgroundColor: TEXT,
    borderColor: TEXT,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: MUTED,
  },
  chipTextoActivo: {
    color: SURFACE,
  },
  tarjeta: {
    height: ALTO,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: ELEVADO, // mientras cargan las teselas del mapa
  },
  flex: {
    flex: 1,
  },
  presionado: {
    opacity: 0.7,
  },
  arriba: {
    position: "absolute",
    top: SPACING,
    left: SPACING,
    right: SPACING,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  botones: {
    flexDirection: "row",
    gap: 6,
  },
  redondo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  editar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  editarTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  llegar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: PRIMARY,
  },
  llegarTexto: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  ficha: {
    position: "absolute",
    left: SPACING,
    right: SPACING,
    bottom: SPACING,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
    paddingHorizontal: SPACING * 1.2,
    paddingVertical: SPACING * 0.8,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
  },
  fichaHora: {
    fontSize: 22,
    fontWeight: "700",
    color: "#121212",
  },
  fichaEtiqueta: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: PRIMARY,
  },
  fichaLugar: {
    fontSize: 13,
    fontWeight: "600",
    color: "#121212",
    marginTop: 1,
  },
});

import {
  BORDER,
  DARK_BG,
  SURFACE,
  FUENTE,
  HOME_PADDING as PADDING,
  MUTED,
  PRIMARY,
  SPACING,
  TEXT,
} from "@/constants/constans";
import { IconName } from "@/types/typesCronogramas";
import Octicons from "@expo/vector-icons/Octicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, LinearTransition } from "react-native-reanimated";

type Props<T extends string> = {
  opciones: { id: T; label: string; icono?: IconName }[];
  activo: T;
  onCambiar: (id: T) => void;
  // pastilla: botones grandes con fondo que se desliza (mas notorio)
  variante?: "linea" | "pastilla";
};

type Medida = { x: number; ancho: number };

// al cambiar de tab, la pastilla (o la linea) se desliza a su nuevo lugar
const DESLIZAR = LinearTransition.duration(260).easing(
  Easing.out(Easing.cubic),
);

// Tabs de texto con linea roja bajo el activo (para cambiar de vista en una pantalla).
// La linea se desliza de un tab al otro.
export default function TabsSuperiores<T extends string>({
  opciones,
  activo,
  onCambiar,
  variante = "linea",
}: Props<T>) {
  const pastilla = variante === "pastilla";
  // posicion y ancho de cada tab (se miden al dibujarse)
  const [medidas, setMedidas] = useState<Partial<Record<T, Medida>>>({});
  // La pastilla se dibuja directo con la medida del tab activo (antes
  // dependia de una animacion que a veces no se pintaba al entrar: el texto
  // activo quedaba oscuro sobre fondo oscuro). Solo el cambio se anima
  const m = medidas[activo];
  const lineaStyle = m ? { left: m.x, width: m.ancho } : { width: 0 };
  // sin medir aun: el texto activo en claro (todavia no hay pastilla blanca)
  const conFondo = !!m;

  return (
    <View
      style={pastilla ? styles.pastillas : styles.tabs}
      accessibilityRole="tablist"
    >
      {/* fondo blanco que se desliza bajo la opcion activa */}
      {pastilla && (
        <Animated.View
          pointerEvents="none"
          layout={DESLIZAR}
          style={[styles.fondoActivo, lineaStyle]}
        />
      )}
      {opciones.map((o) => {
        const esActivo = o.id === activo;
        return (
          <Pressable
            key={o.id}
            onPress={() => onCambiar(o.id)}
            onLayout={(e) => {
              const { x: px, width } = e.nativeEvent.layout;
              setMedidas((prev) => ({
                ...prev,
                [o.id]: { x: px, ancho: width },
              }));
            }}
            // area de toque mas grande que el texto
            hitSlop={{ top: 6, bottom: 6, left: 12, right: 12 }}
            style={pastilla ? styles.pastilla : styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: esActivo }}
          >
            {pastilla && o.icono && (
              <Octicons
                name={o.icono}
                size={16}
                color={esActivo ? (conFondo ? DARK_BG : TEXT) : MUTED}
              />
            )}
            <Text
              // con letra grande en el telefono: una linea que se achica
              // para caber (si no, se corta dentro de la pastilla)
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={
                pastilla
                  ? [
                      styles.pastillaTexto,
                      esActivo &&
                        (conFondo ? styles.pastillaActiva : styles.textoActivo),
                    ]
                  : [styles.texto, esActivo && styles.textoActivo]
              }
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
      {!pastilla && (
        <Animated.View
          pointerEvents="none"
          layout={DESLIZAR}
          style={[styles.linea, lineaStyle]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    gap: SPACING * 2.6,
    paddingHorizontal: PADDING,
    paddingTop: SPACING / 2,
    marginBottom: SPACING / 2,
    // linea fina de base: los tabs se leen como un grupo
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
  },
  tab: {
    paddingTop: 6,
    paddingBottom: 2, // lugar para la linea roja
  },
  texto: {
    fontFamily: FUENTE.medium,
    fontSize: 14,
    color: MUTED,
    paddingBottom: 10,
  },
  textoActivo: {
    fontFamily: FUENTE.semibold,
    color: TEXT,
  },
  pastillas: {
    flexDirection: "row",
    marginHorizontal: PADDING,
    marginTop: SPACING / 2,
    marginBottom: SPACING,
    padding: 4,
    borderRadius: 18,
    backgroundColor: SURFACE,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  pastilla: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
  },
  fondoActivo: {
    position: "absolute",
    top: 4,
    left: 0,
    height: 46,
    borderRadius: 14,
    backgroundColor: TEXT,
  },
  pastillaTexto: {
    flexShrink: 1,
    fontFamily: FUENTE.semibold,
    fontSize: 16,
    color: MUTED,
  },
  pastillaActiva: {
    color: DARK_BG,
  },
  // linea roja que se desliza (queda sobre la linea de base)
  linea: {
    position: "absolute",
    left: 0,
    bottom: -StyleSheet.hairlineWidth,
    height: 2,
    borderRadius: 1,
    backgroundColor: PRIMARY,
  },
});

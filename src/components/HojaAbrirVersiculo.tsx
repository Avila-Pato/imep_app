import {
  BORDER,
  DARK_BG,
  FUENTE,
  MUTED,
  PRIMARY,
  SPACING,
  SURFACE,
  TEXT,
} from "@/constants/constans";
import { irABiblia, VersoParaAbrir } from "@/utils/abrirEnBiblia";
import Octicons from "@expo/vector-icons/Octicons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Al tocar un versiculo en "Mis me gusta" o "Versículos y oraciones":
// una hoja (con el estilo de la app, no la alerta del sistema) con la
// opcion de leerlo en la Biblia
export default function HojaAbrirVersiculo({
  verso,
  onCerrar,
}: {
  verso: VersoParaAbrir | null;
  onCerrar: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={!!verso}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <Pressable
        style={styles.fondo}
        onPress={onCerrar}
        accessibilityLabel="Cerrar"
      />
      {verso && (
        <View
          style={[styles.hoja, { paddingBottom: insets.bottom + SPACING * 2 }]}
        >
          <View style={styles.asa} />
          <View style={styles.citaFila}>
            <Octicons name="book" size={14} color={PRIMARY} />
            <Text style={styles.cita}>{verso.cita}</Text>
          </View>
          <Text style={styles.texto} numberOfLines={6}>
            «{verso.texto}»
          </Text>
          <Pressable
            onPress={() => {
              onCerrar();
              irABiblia(verso);
            }}
            style={({ pressed }) => [
              styles.boton,
              pressed && styles.presionado,
            ]}
          >
            <Octicons name="book" size={16} color={DARK_BG} />
            <Text style={styles.botonTexto}>Leer en la Biblia</Text>
          </Pressable>
          <Pressable
            onPress={onCerrar}
            hitSlop={8}
            style={({ pressed }) => [
              styles.secundario,
              pressed && styles.presionado,
            ]}
          >
            <Text style={styles.secundarioTexto}>Cerrar</Text>
          </Pressable>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  hoja: {
    gap: SPACING * 1.2,
    paddingTop: 10,
    paddingHorizontal: SPACING * 2,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: SURFACE,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  asa: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: MUTED,
    marginBottom: 4,
  },
  citaFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cita: {
    fontFamily: FUENTE.semibold,
    fontSize: 15,
    color: TEXT,
  },
  texto: {
    fontFamily: FUENTE.biblia,
    fontSize: 17,
    lineHeight: 26,
    color: TEXT,
  },
  boton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: SPACING * 0.6,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: TEXT,
  },
  botonTexto: {
    fontFamily: FUENTE.semibold,
    fontSize: 15,
    color: DARK_BG,
  },
  secundario: {
    alignItems: "center",
    paddingVertical: 8,
  },
  secundarioTexto: {
    fontFamily: FUENTE.medium,
    fontSize: 14,
    color: MUTED,
  },
  presionado: {
    opacity: 0.6,
  },
});

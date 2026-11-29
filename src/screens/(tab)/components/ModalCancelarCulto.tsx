import ConBordes from "@/components/ConBordes";
import {
  BORDER,
  DARK_BG,
  FUENTE,
  LINEA,
  MUTED,
  PLACEHOLDER,
  PRIMARY,
  SPACING,
  SURFACE,
  TEXT,
  primarioAlfa,
} from "@/constants/constans";
import Octicons from "@expo/vector-icons/Octicons";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// Hoja del cronograma (quien publica anuncios): cancelar el culto del dia
// elegido. El motivo es opcional; a toda la iglesia le llega la notificacion.
// Se monta al abrirse (asi el motivo parte vacio)
export default function ModalCancelarCulto({
  visible,
  fecha,
  onConfirmar,
  onCerrar,
}: {
  visible: boolean;
  fecha: string; // "Domingo, 30 de noviembre"
  onConfirmar: (motivo: string) => void;
  onCerrar: () => void;
}) {
  if (!visible) return null;
  return <Hoja fecha={fecha} onConfirmar={onConfirmar} onCerrar={onCerrar} />;
}

function Hoja({
  fecha,
  onConfirmar,
  onCerrar,
}: {
  fecha: string;
  onConfirmar: (motivo: string) => void;
  onCerrar: () => void;
}) {
  const [motivo, setMotivo] = useState("");

  return (
    <Modal
      navigationBarTranslucent
      statusBarTranslucent
      visible
      transparent
      animationType="slide"
      onRequestClose={onCerrar}
    >
      <ConBordes>
        {(insets) => (
          <>
            <Pressable style={styles.fondo} onPress={onCerrar} />
            <KeyboardAvoidingView
              behavior="padding"
              style={styles.zona}
              pointerEvents="box-none"
            >
              <View
                style={[
                  styles.hoja,
                  { paddingBottom: insets.bottom + SPACING },
                ]}
              >
                <View style={styles.asa} />
                <ScrollView
                  contentContainerStyle={styles.contenido}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.cabecera}>
                    <View style={styles.icono}>
                      <Octicons name="x-circle" size={18} color={PRIMARY} />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.titulo}>Cancelar culto</Text>
                      <Text style={styles.subtitulo}>{fecha}</Text>
                    </View>
                    <Pressable
                      onPress={onCerrar}
                      hitSlop={10}
                      accessibilityLabel="Cerrar"
                    >
                      <Octicons name="x" size={18} color={MUTED} />
                    </Pressable>
                  </View>

                  <Text style={styles.ayuda}>
                    A todos los hermanos les llegará una notificación, y lo
                    verán en Anuncios y en el cronograma.
                  </Text>

                  <Text style={styles.etiqueta}>MOTIVO (OPCIONAL)</Text>
                  <TextInput
                    value={motivo}
                    onChangeText={setMotivo}
                    placeholder="Ej: por la lluvia, nos vemos el domingo"
                    placeholderTextColor={PLACEHOLDER}
                    maxLength={140}
                    multiline
                    style={styles.input}
                  />

                  <Pressable
                    onPress={() => onConfirmar(motivo)}
                    style={({ pressed }) => [
                      styles.boton,
                      pressed && styles.presionado,
                    ]}
                  >
                    <Octicons name="bell" size={15} color="#FFFFFF" />
                    <Text style={styles.botonTexto}>
                      Cancelar culto y avisar
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={onCerrar}
                    style={({ pressed }) => [
                      styles.volver,
                      pressed && styles.presionado,
                    ]}
                  >
                    <Text style={styles.volverTexto}>Volver</Text>
                  </Pressable>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </>
        )}
      </ConBordes>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  presionado: {
    opacity: 0.7,
  },
  fondo: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  zona: {
    flex: 1,
    justifyContent: "flex-end",
  },
  hoja: {
    maxHeight: "92%",
    paddingTop: SPACING,
    backgroundColor: SURFACE,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: BORDER,
  },
  asa: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: LINEA,
  },
  contenido: {
    paddingHorizontal: SPACING * 2,
    paddingTop: SPACING,
    gap: SPACING * 1.2,
  },
  cabecera: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING * 1.2,
  },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: primarioAlfa(0.14),
  },
  titulo: {
    fontFamily: FUENTE.bibliaFuerte,
    fontSize: 22,
    color: TEXT,
  },
  subtitulo: {
    fontSize: 13,
    color: MUTED,
    marginTop: 2,
  },
  ayuda: {
    fontSize: 13,
    lineHeight: 19,
    color: MUTED,
  },
  etiqueta: {
    marginTop: SPACING / 2,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: MUTED,
  },
  input: {
    minHeight: 80,
    padding: SPACING * 1.2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: DARK_BG,
    fontSize: 15,
    color: TEXT,
    textAlignVertical: "top",
  },
  boton: {
    flexDirection: "row",
    gap: 8,
    minHeight: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: PRIMARY,
    marginTop: SPACING / 2,
  },
  botonTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  volver: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  volverTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: MUTED,
  },
});

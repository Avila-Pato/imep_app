import {
  BORDER,
  DARK_BG,
  FUENTE,
  MUTED,
  PRIMARY,
  SPACING,
  SURFACE,
  TEXT,
  primarioAlfa,
} from "@/constants/constans";
import { useVerificarCodigo } from "@/hooks/useVerificarCodigo";
import { codigoVisible } from "@/utils/invitacion";
import Octicons from "@expo/vector-icons/Octicons";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

// Llego con un enlace de invitacion (o instalo la app desde el): antes de
// empezar el onboarding se le dice a que iglesia (o sala) lo invitaron, para
// que sepa que el codigo ya quedo guardado y que al final entra con un toque
export default function ModalInvitado({
  codigo,
  onEmpezar,
  onYaTengoCuenta,
}: {
  codigo: string;
  onEmpezar: () => void;
  onYaTengoCuenta: () => void;
}) {
  const v = useVerificarCodigo(codigo);
  const invalido = v.estado === "invalido";

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onEmpezar}
    >
      <View style={styles.fondo}>
        <View style={styles.tarjeta}>
          <View style={[styles.icono, invalido && styles.iconoApagado]}>
            <Octicons
              name={invalido ? "alert" : "people"}
              size={26}
              color={invalido ? MUTED : PRIMARY}
            />
          </View>

          {v.estado === "valido" ? (
            <>
              <Text style={styles.etiqueta}>
                {v.sala ? "TE INVITARON A LA SALA" : "TE INVITARON A"}
              </Text>
              <Text style={styles.nombre}>{v.sala ?? v.iglesia}</Text>
              {!!v.sala && !!v.iglesia && (
                <Text style={styles.de}>de {v.iglesia}</Text>
              )}
            </>
          ) : invalido ? (
            <>
              <Text style={styles.titulo}>Esta invitación ya no sirve</Text>
              <Text style={styles.texto}>
                El código pudo haber cambiado. Pídele uno nuevo a tu pastor o
                líder; igual puedes empezar y escribirlo al final.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.titulo}>¡Te invitaron a tu iglesia!</Text>
              {v.estado === "revisando" && (
                <View style={styles.revisando}>
                  <ActivityIndicator size="small" color={MUTED} />
                  <Text style={styles.texto}>Revisando la invitación…</Text>
                </View>
              )}
            </>
          )}

          <View style={styles.codigo}>
            <Octicons name="key" size={13} color={MUTED} />
            <Text style={styles.codigoTexto}>{codigoVisible(codigo)}</Text>
            {!invalido && (
              <Text style={styles.guardado}>· guardado</Text>
            )}
          </View>

          {!invalido && (
            <Text style={styles.texto}>
              Primero cuéntanos un poco de ti (toma 2 minutos). Al final
              entras con un toque, sin escribir el código.
            </Text>
          )}

          <Pressable
            onPress={onEmpezar}
            style={({ pressed }) => [styles.boton, pressed && styles.presionado]}
          >
            <Text style={styles.botonTexto}>Empezar</Text>
            <Octicons name="arrow-right" size={16} color={DARK_BG} />
          </Pressable>
          <Pressable
            onPress={onYaTengoCuenta}
            hitSlop={8}
            style={({ pressed }) => [styles.cuenta, pressed && styles.presionado]}
          >
            <Text style={styles.cuentaTexto}>
              ¿Ya usabas Congrega? Entra con tu cuenta
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: "center",
    padding: SPACING * 2.4,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  tarjeta: {
    alignItems: "center",
    gap: SPACING,
    padding: SPACING * 2.4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: SURFACE,
  },
  icono: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING / 2,
    backgroundColor: primarioAlfa(0.14),
  },
  iconoApagado: {
    backgroundColor: BORDER,
  },
  etiqueta: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.6,
    color: PRIMARY,
    textAlign: "center",
  },
  nombre: {
    fontFamily: FUENTE.bibliaFuerte,
    fontSize: 28,
    color: TEXT,
    textAlign: "center",
  },
  de: {
    marginTop: -4,
    fontSize: 15,
    color: MUTED,
    textAlign: "center",
  },
  titulo: {
    fontFamily: FUENTE.bibliaFuerte,
    fontSize: 22,
    color: TEXT,
    textAlign: "center",
  },
  revisando: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  texto: {
    fontSize: 14,
    lineHeight: 20,
    color: MUTED,
    textAlign: "center",
  },
  codigo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DARK_BG,
  },
  codigoTexto: {
    fontFamily: FUENTE.semibold,
    fontSize: 14,
    letterSpacing: 2,
    color: TEXT,
  },
  guardado: {
    fontSize: 12,
    color: MUTED,
  },
  boton: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: 8,
    minHeight: 52,
    marginTop: SPACING,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TEXT,
  },
  botonTexto: {
    fontSize: 16,
    fontWeight: "600",
    color: DARK_BG,
  },
  presionado: {
    opacity: 0.7,
  },
  cuenta: {
    paddingVertical: 4,
  },
  cuentaTexto: {
    fontSize: 13,
    color: MUTED,
    textDecorationLine: "underline",
  },
});

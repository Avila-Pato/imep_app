import { Esqueleto } from "@/components/Esqueleto";
import ConBordes from "@/components/ConBordes";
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
import {
  asegurarCodigo,
  marcarCodigoVisto,
  useCodigoVisto,
  useEsPastor,
  useEstudios,
} from "@/store/estudios";
import { codigoVisible, mensajeInvitacion } from "@/utils/invitacion";
import Octicons from "@expo/vector-icons/Octicons";
import { useEffect } from "react";
import { Modal, Pressable, Share, StyleSheet, Text, View } from "react-native";

// Al entrar por primera vez, el pastor ve su codigo y puede mandar la
// invitacion (enlace para descargar/abrir la app + el codigo). Se le cuenta
// DONDE lo encontrara siempre (Perfil › Codigo de la iglesia). Una sola vez
export default function CodigoPastor() {
  const esPastor = useEsPastor();
  const visto = useCodigoVisto();
  const { iglesia, codigos } = useEstudios("iglesia", "codigos");
  const general = codigos.general;
  const mostrar = esPastor && !visto && !!iglesia;

  // el codigo se crea en el servidor (igual que en el panel)
  useEffect(() => {
    if (mostrar && !general) asegurarCodigo("general");
  }, [mostrar, general]);

  if (!mostrar) return null;

  const cerrar = () => marcarCodigoVisto();
  // la invitacion completa: con el enlace descargan o abren Congrega y el
  // codigo ya va adentro (WhatsApp, SMS...)
  const enviar = () => {
    if (!general) return;
    Share.share({
      message: mensajeInvitacion(iglesia?.sede ?? "mi iglesia", general.codigo),
    }).catch(() => {});
  };

  return (
    <Modal
      navigationBarTranslucent
      statusBarTranslucent
      visible
      transparent
      animationType="fade"
      onRequestClose={cerrar}
    >
      <ConBordes>
        {() => (
          <View style={styles.fondo}>
            <View style={styles.tarjeta}>
              <View style={styles.icono}>
                <Octicons name="key" size={22} color={PRIMARY} />
              </View>
              <Text style={styles.titulo}>Tu código de invitación</Text>
              <Text style={styles.texto}>
                Envíales la invitación: con el enlace descargan o abren Congrega
                y entran a {iglesia?.sede ?? "tu iglesia"} con este código.
              </Text>

              {/* el codigo, grande */}
              <View style={styles.codigoCaja}>
                {general ? (
                  <Text style={styles.codigo} selectable>
                    {codigoVisible(general.codigo)}
                  </Text>
                ) : (
                  <Esqueleto ancho={140} alto={34} radio={8} />
                )}
              </View>

              {/* donde esta siempre */}
              <View style={styles.donde}>
                <Text style={styles.dondeEtiqueta}>
                  SIEMPRE LO ENCUENTRAS EN
                </Text>
                <View style={styles.ruta}>
                  <View style={styles.paso}>
                    <Octicons name="person" size={12} color={TEXT} />
                    <Text style={styles.pasoTexto}>Perfil</Text>
                  </View>
                  <Octicons name="chevron-right" size={12} color={MUTED} />
                  <View style={styles.paso}>
                    <Octicons name="key" size={12} color={TEXT} />
                    <Text style={styles.pasoTexto}>Código de la iglesia</Text>
                  </View>
                </View>
                <Text style={styles.ayuda}>
                  Si necesitas tu código otra vez, en tu Perfil puedes verlo,
                  enviar la invitación o mostrar el QR en el culto.
                </Text>
              </View>

              <View style={styles.botones}>
                <Pressable
                  onPress={enviar}
                  disabled={!general}
                  style={({ pressed }) => [
                    styles.principal,
                    !general && styles.apagado,
                    pressed && styles.presionado,
                  ]}
                >
                  <Octicons name="share-android" size={15} color={DARK_BG} />
                  <Text style={styles.principalTexto}>Enviar invitación</Text>
                </Pressable>
              </View>
              <Pressable onPress={cerrar} hitSlop={8} style={styles.despues}>
                <Text style={styles.despuesTexto}>Entendido</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ConBordes>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: "center",
    padding: SPACING * 2.4,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  tarjeta: {
    alignItems: "center",
    gap: SPACING * 1.2,
    padding: SPACING * 2.4,
    borderRadius: 24,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  icono: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: primarioAlfa(0.14),
  },
  titulo: {
    fontFamily: FUENTE.bibliaFuerte,
    fontSize: 24,
    color: TEXT,
    textAlign: "center",
  },
  texto: {
    fontFamily: FUENTE.regular,
    fontSize: 14,
    lineHeight: 20,
    color: MUTED,
    textAlign: "center",
  },
  codigoCaja: {
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: DARK_BG,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: PRIMARY,
  },
  codigo: {
    fontFamily: FUENTE.semibold,
    fontSize: 32,
    letterSpacing: 6,
    color: TEXT,
  },
  donde: {
    alignSelf: "stretch",
    gap: 8,
    padding: SPACING * 1.4,
    borderRadius: 16,
    backgroundColor: DARK_BG,
  },
  dondeEtiqueta: {
    fontFamily: FUENTE.semibold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: MUTED,
  },
  ruta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  paso: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: SURFACE,
  },
  pasoTexto: {
    fontFamily: FUENTE.semibold,
    fontSize: 13,
    color: TEXT,
  },
  ayuda: {
    fontFamily: FUENTE.regular,
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
  },
  botones: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: SPACING,
    marginTop: SPACING / 2,
  },
  principal: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TEXT,
  },
  principalTexto: {
    fontFamily: FUENTE.semibold,
    fontSize: 15,
    color: DARK_BG,
  },
  despues: {
    paddingVertical: 6,
  },
  despuesTexto: {
    fontFamily: FUENTE.medium,
    fontSize: 14,
    color: MUTED,
  },
  apagado: {
    opacity: 0.4,
  },
  presionado: {
    opacity: 0.7,
  },
});

import {
  BORDER,
  MUTED,
  PRIMARY,
  SPACING,
  SURFACE,
  TEXT,
  PLACEHOLDER,
} from "@/constants/constans";
import { useUnirse } from "@/hooks/useUnirse";
import { useVerificarCodigo } from "@/hooks/useVerificarCodigo";
import { guardarInvitacion, useEstudios } from "@/store/estudios";
import Octicons from "@expo/vector-icons/Octicons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BotonPrincipal, Paso, Subtitulo, Titulo } from "./ui";

// Hermanos: unirse a su iglesia con la invitacion del pastor (opcional).
// Al unirse, en Inicio aparece el mapa con la ubicacion de la iglesia; si la
// invitacion es de un grupo, tambien entra a su sala
// El codigo se revisa en el servidor: si no existe, no deja unirse
export default function PasoGrupo({ onSeguir }: { onSeguir: () => void }) {
  // si llego por un enlace de invitacion, el codigo ya viene escrito
  const { invitacion } = useEstudios("invitacion");
  const [enlace, setEnlace] = useState(invitacion ?? "");
  const [error, setError] = useState(false);
  const [uniendo, setUniendo] = useState(false);
  const unirse = useUnirse();
  // vista previa mientras escribe (a que iglesia/sala lo lleva)
  const revision = useVerificarCodigo(enlace);
  const valida = revision.estado === "valido";

  const usar = async () => {
    if (!valida || uniendo) return;
    setUniendo(true);
    const r = await unirse(enlace);
    setUniendo(false);
    if (!r) return setError(true);
    guardarInvitacion(null);
    onSeguir();
  };

  return (
    <Paso
      pie={
        <BotonPrincipal
          texto={uniendo ? "Uniéndote…" : "Unirme a mi iglesia"}
          onPress={usar}
          deshabilitado={!valida || uniendo}
        />
      }
    >
      <Titulo texto="Únete a tu " destacado="iglesia" />
      <Subtitulo>
        Si tu pastor o tu líder te envió un enlace de invitación, pégalo aquí.
        Verás la ubicación de tu iglesia y, si es de un grupo, entrarás a su
        sala.
      </Subtitulo>

      <View
        style={[
          styles.input,
          (error || revision.estado === "invalido") && styles.inputError,
        ]}
      >
        <Octicons name="link" size={14} color={MUTED} />
        <TextInput
          value={enlace}
          onChangeText={(t) => {
            setEnlace(t);
            setError(false);
          }}
          onSubmitEditing={usar}
          placeholder="Pega el enlace o código"
          placeholderTextColor={PLACEHOLDER}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.inputTexto}
        />
      </View>
      {revision.estado === "revisando" ? (
        <View style={styles.fila}>
          <ActivityIndicator size="small" color={MUTED} />
          <Text style={styles.revisando}>Revisando el código…</Text>
        </View>
      ) : revision.estado === "sin-conexion" ? (
        <Text style={styles.error}>
          No pudimos revisar el código: no hay conexión con el servidor. Revisa
          tu internet y{" "}
          <Text
            onPress={revision.reintentar}
            style={{ textDecorationLine: "underline" }}
          >
            toca aquí para reintentar
          </Text>
          .
        </Text>
      ) : error || revision.estado === "invalido" ? (
        <Text style={styles.error}>
          Este código no existe. Revisa que esté bien escrito o pídele uno nuevo
          a tu pastor.
        </Text>
      ) : (
        valida && (
          <Text style={styles.ok}>
            {/* sin el nombre de la iglesia: un hermano puede estar en varias */}
            Código válido ✓ Toca «Unirme a mi iglesia» para continuar.
          </Text>
        )
      )}

      {/* justo debajo del campo, para que se vea (abajo se perdia) */}
      <Pressable
        onPress={onSeguir}
        hitSlop={6}
        style={({ pressed }) => [styles.despues, pressed && styles.presionado]}
      >
        <Octicons name="arrow-right" size={14} color={TEXT} />
        <Text style={styles.despuesTexto}>Aún no tengo invitación</Text>
      </Pressable>
      <Text style={styles.despuesAyuda}>
        Puedes seguir sin unirte. Cuando te llegue la invitación, ábrela o ve a
        tu Perfil y toca «Tengo un código».
      </Text>
    </Paso>
  );
}

const styles = StyleSheet.create({
  presionado: {
    opacity: 0.7,
  },
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING,
    minHeight: 52,
    paddingHorizontal: SPACING * 1.4,
    borderRadius: 16,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  inputError: {
    borderColor: PRIMARY,
  },
  inputTexto: {
    flex: 1,
    fontSize: 15,
    color: TEXT,
  },
  error: {
    fontSize: 12,
    lineHeight: 17,
    color: PRIMARY,
  },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  revisando: {
    fontSize: 12,
    color: MUTED,
  },
  ok: {
    fontSize: 12,
    fontWeight: "600",
    color: TEXT,
  },
  despues: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING * 0.8,
    minHeight: 48,
    marginTop: SPACING,
    paddingHorizontal: SPACING * 1.4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  despuesAyuda: {
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
    textAlign: "center",
  },
  despuesTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: TEXT,
  },
});

// Explica en corto por que fallo algo con el servidor o con Google.
// Se muestra en letra chica debajo del aviso: sirve para saber que paso
// en el telefono de un hermano (sin tener que conectarlo a la compu)
export function motivoError(e: unknown): string {
  const msg = String((e as Error)?.message ?? e ?? "").trim();
  if (/network|fetch|failed to connect|timeout|internet|unable to resolve/i.test(msg))
    return "Sin conexión con el servidor. Revisa tu internet (prueba con datos o con otro wifi).";
  if (/rate limit|too many/i.test(msg))
    return "Demasiados intentos seguidos. Espera unos minutos y prueba otra vez.";
  if (/DEVELOPER_ERROR|developer error/i.test(msg))
    return "Google no reconoce esta instalación. Instala la app desde Google Play.";
  if (/play services/i.test(msg))
    return "Actualiza «Servicios de Google Play» en este teléfono.";
  return msg.slice(0, 140) || "error desconocido";
}

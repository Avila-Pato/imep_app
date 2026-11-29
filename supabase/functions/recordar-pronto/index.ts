// Cada 15 minutos (pg_cron): avisa lo que empieza en las proximas 2 horas
//   anuncio con hora -> a toda su iglesia ("Hoy: Noche de alabanza")
//   turno            -> a esa persona ("Hoy te toca: Palabra 🙌")
// La base de datos anota cada aviso: nunca se manda dos veces.
// La llama solo el cron, con el secreto CRON_SECRET en Authorization
import { admin, enviar, json } from "../_shared/push.ts";

Deno.serve(async (req) => {
  const secreto = Deno.env.get("CRON_SECRET");
  if (!secreto || req.headers.get("Authorization") !== `Bearer ${secreto}`) {
    return json({ error: "no autorizado" }, 401);
  }

  const { data, error } = await admin().rpc("avisos_pronto", {
    p_zona: "America/Santiago",
  });
  if (error) return json({ error: error.message }, 500);

  type Fila = {
    token: string;
    titulo: string;
    cuerpo: string;
    url: string;
    iglesia_id: string;
  };
  const filas = (data ?? []) as Fila[];

  // Turnos de un culto cancelado hoy (anuncio "cancelado"): no se recuerdan.
  // La fecha de hoy en Chile, igual que avisos_pronto
  const hoy = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Santiago",
  });
  const { data: cancelados } = await admin()
    .from("anuncios")
    .select("iglesia_id")
    .eq("categoria", "cancelado")
    .eq("fecha", hoy);
  const sinCulto = new Set(
    (cancelados ?? []).map((c: { iglesia_id: string }) => c.iglesia_id),
  );
  const esTurno = (f: Fila) => f.url.includes("cronograma");

  const resultado = await enviar(
    filas
      .filter((f) => !(esTurno(f) && sinCulto.has(f.iglesia_id)))
      .map((f) => ({
      to: f.token,
      title: f.titulo,
      body: f.cuerpo,
      data: { url: f.url, iglesia_id: f.iglesia_id },
    })),
  );
  return json(resultado);
});

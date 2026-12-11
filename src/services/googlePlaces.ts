import { Platform } from "react-native";
import type { Lugar } from "./direcciones";

// Buscador de Google (Places API New: "Text Search"). Entiende direcciones
// mal escritas, numeros de casa y lugares ("iglesia evangelica maipu").
// La clave esta restringida a la app Android: Google la acepta solo si la
// llamada trae el paquete y la huella de la firma (headers de abajo).
// En la web no se usa (la clave no sirve ahi): sigue OpenStreetMap
const CLAVE = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
const PAQUETE = "com.avilapato.congrega";
// SHA-1 de la firma de EAS (sin ":"), la misma que se puso en Google Cloud
const FIRMA = "C55D4669317C9B0BFF06C36E1CA279638D31CB4A";

export const hayGoogle = () => !!CLAVE && Platform.OS === "android";

type Cerca = { lat: number; lng: number };
type Respuesta = {
  places?: {
    formattedAddress?: string;
    displayName?: { text?: string };
    location?: { latitude: number; longitude: number };
  }[];
};

export async function buscarEnGoogle(
  texto: string,
  signal?: AbortSignal,
  cerca?: Cerca,
): Promise<Lugar[]> {
  const res = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": CLAVE!,
        "X-Android-Package": PAQUETE,
        "X-Android-Cert": FIRMA,
        // solo lo necesario (pedir menos campos cuesta menos)
        "X-Goog-FieldMask":
          "places.formattedAddress,places.displayName,places.location",
      },
      body: JSON.stringify({
        textQuery: texto,
        languageCode: "es",
        pageSize: 6,
        // primero lo cercano a lo que se ve en el mapa (o al telefono)
        ...(cerca
          ? {
              locationBias: {
                circle: {
                  center: { latitude: cerca.lat, longitude: cerca.lng },
                  radius: 30000,
                },
              },
            }
          : {}),
      }),
    },
  );
  if (!res.ok) throw new Error(`Google ${res.status}`);
  const j: Respuesta = await res.json();
  return (j.places ?? [])
    .filter((p) => p.location)
    .map((p) => {
      const nombre = p.displayName?.text;
      const dir = p.formattedAddress ?? "";
      return {
        // un lugar con nombre ("Plaza de Maipú") muestra el nombre y la direccion
        direccion:
          nombre && !dir.startsWith(nombre) ? `${nombre}, ${dir}` : dir,
        lat: p.location!.latitude,
        lng: p.location!.longitude,
      };
    });
}

// ── Autocompletar (como Google Maps): sugerencias mientras escribe ──
// Las sugerencias no traen coordenadas: al tocar una se piden sus datos.
// Todo con el mismo "token de sesion" (escribir + elegir), asi Google lo
// cobra como una sola busqueda (y entra en el uso gratis del mes)

export type Sugerencia = {
  id: string; // placeId de Google
  titulo: string; // "Av. Los Pinos 1234" o "Plaza de Maipú"
  detalle: string; // "Maipú, Región Metropolitana, Chile"
};

const ENCABEZADOS = () => ({
  "Content-Type": "application/json",
  "X-Goog-Api-Key": CLAVE!,
  "X-Android-Package": PAQUETE,
  "X-Android-Cert": FIRMA,
});

export const nuevaSesion = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

type RespuestaSugerencias = {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }[];
};

export async function sugerenciasGoogle(
  texto: string,
  sesion: string,
  signal?: AbortSignal,
  cerca?: Cerca,
): Promise<Sugerencia[]> {
  const res = await fetch(
    "https://places.googleapis.com/v1/places:autocomplete",
    {
      method: "POST",
      signal,
      headers: ENCABEZADOS(),
      body: JSON.stringify({
        input: texto,
        languageCode: "es",
        sessionToken: sesion,
        // primero lo cercano a lo que se ve en el mapa (cualquier pais)
        ...(cerca
          ? {
              locationBias: {
                circle: {
                  center: { latitude: cerca.lat, longitude: cerca.lng },
                  radius: 50000,
                },
              },
            }
          : {}),
      }),
    },
  );
  if (!res.ok) throw new Error(`Google ${res.status}`);
  const j: RespuestaSugerencias = await res.json();
  return (j.suggestions ?? []).flatMap((s) => {
    const p = s.placePrediction;
    if (!p?.placeId) return [];
    const titulo =
      p.structuredFormat?.mainText?.text ?? p.text?.text ?? "Lugar";
    return [
      {
        id: p.placeId,
        titulo,
        detalle: p.structuredFormat?.secondaryText?.text ?? "",
      },
    ];
  });
}

type RespuestaLugar = {
  shortFormattedAddress?: string;
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
};

// Toco una sugerencia: su punto y su direccion corta ("Av. Los Pinos 1234, Maipú")
export async function lugarDeGoogle(
  s: Sugerencia,
  sesion: string,
): Promise<Lugar> {
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(s.id)}?languageCode=es&sessionToken=${encodeURIComponent(sesion)}`,
    {
      headers: {
        ...ENCABEZADOS(),
        // solo lo necesario (estos campos son los mas baratos)
        "X-Goog-FieldMask": "location,shortFormattedAddress,formattedAddress",
      },
    },
  );
  if (!res.ok) throw new Error(`Google ${res.status}`);
  const j: RespuestaLugar = await res.json();
  if (!j.location) throw new Error("Google sin ubicacion");
  const corta = j.shortFormattedAddress ?? j.formattedAddress ?? s.detalle;
  return {
    // un lugar con nombre ("Plaza de Maipú") lleva el nombre adelante
    direccion: corta.startsWith(s.titulo) ? corta : `${s.titulo}, ${corta}`,
    lat: j.location.latitude,
    lng: j.location.longitude,
  };
}

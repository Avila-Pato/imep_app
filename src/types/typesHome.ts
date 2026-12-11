import { HorarioCulto } from "./typesAnuncios";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import { ComponentProps } from "react";

export type PalabraDelDia = {
  texto: string;
  cita: string;
};

export type Iglesia = {
  id?: string; // separa los datos de cada iglesia (las antiguas no lo tienen)
  subida?: boolean; // ya esta en el servidor (si luego no aparece, se borro)
  // dias y horarios de culto de esta iglesia (sin dato = aun no los configura)
  horarios?: HorarioCulto[];
  unido?: string; // ISO: desde cuando ESTA PERSONA esta en esta iglesia
  sede: string;
  lugar: string;
  direccion: string; // se usa en "Como llegar" (Google/Apple ubican el numero exacto)
  // Ubicacion del templo para dibujar el mapa. null = el pastor aun no la
  // agrega (la puede poner despues): sin mapa ni "Como llegar"
  lat: number | null;
  lng: number | null;
  // logo (opcional): se ve en el pin del mapa. URL https, o la foto del
  // telefono mientras se sube. "" = el pastor lo quito
  logo?: string;
};

export type RedSocial = {
  id: string;
  nombre: string;
  usuario: string; // como se muestra, ej: "@iglesia"
  url: string;
  icono: ComponentProps<typeof FontAwesome6>["name"];
};

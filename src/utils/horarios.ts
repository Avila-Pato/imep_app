import { HorarioCulto } from "@/types/typesAnuncios";

// Lunes primero (como el calendario); el valor es Date.getDay()
export const DIAS = [
  // abreviado de 3 letras: "M" se confundia entre martes y miercoles
  { dia: 1, corto: "Lun", largo: "Lunes" },
  { dia: 2, corto: "Mar", largo: "Martes" },
  { dia: 3, corto: "Mié", largo: "Miércoles" },
  { dia: 4, corto: "Jue", largo: "Jueves" },
  { dia: 5, corto: "Vie", largo: "Viernes" },
  { dia: 6, corto: "Sáb", largo: "Sábado" },
  { dia: 0, corto: "Dom", largo: "Domingo" },
];

export const nombreDia = (dia: number) =>
  DIAS.find((d) => d.dia === dia)?.largo ?? "";

export const diaCorto = (dia: number) =>
  DIAS.find((d) => d.dia === dia)?.corto ?? "";

// orden: lunes a domingo, y por hora dentro del dia
export const ordenarHorarios = (lista: HorarioCulto[]) =>
  [...lista].sort(
    (a, b) =>
      ((a.dia + 6) % 7) - ((b.dia + 6) % 7) || a.hora.localeCompare(b.hora),
  );

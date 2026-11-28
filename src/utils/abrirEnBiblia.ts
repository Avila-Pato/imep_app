import { Href, router } from "expo-router";

// Un versiculo de "Mis me gusta" o "Versículos y oraciones"
export type VersoParaAbrir = {
  cita: string;
  texto: string;
  libro?: string;
  capitulo?: string;
  verso?: string;
};

// Abre ese versiculo en la Biblia normal (no la vista versiculo por
// versiculo): el capitulo, y baja hasta el versiculo
export function irABiblia({ libro, capitulo, verso }: VersoParaAbrir) {
  if (!libro || !capitulo) return;
  router.navigate(
    `/oraciones?libro=${libro}&capitulo=${capitulo}${
      verso ? `&verso=${verso}` : ""
    }` as Href,
  );
}

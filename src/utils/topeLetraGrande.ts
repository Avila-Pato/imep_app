// Tope al tamaño de letra del telefono. Quien tiene la letra muy grande en
// Ajustes la sigue viendo mas grande que el resto (hasta 1.3x), pero sin que
// los textos se corten, se monten o se partan letra por letra.
// Quien usa la letra normal no ve ningun cambio.
//
// React 19 ya no aplica defaultProps a Text, asi que se reemplazan Text y
// TextInput en el modulo de react-native por versiones que traen el tope
// por defecto (cada pantalla puede pasar otro maxFontSizeMultiplier).
// Se importa PRIMERO en el layout raiz.
import { createElement, type ComponentType } from "react";
import { Platform } from "react-native";

export const TOPE_LETRA = 1.3;

function conTope<P extends object>(Original: ComponentType<P>) {
  const ConTope = (props: P) =>
    createElement(Original, { maxFontSizeMultiplier: TOPE_LETRA, ...props });
  // conserva lo estatico (ej: TextInput.State)
  Object.assign(ConTope, Original);
  ConTope.displayName = Original.displayName ?? "Text";
  return ConTope;
}

// en la web no hace falta (y el modulo no se puede cambiar)
if (Platform.OS !== "web") {
  try {
    // el objeto real del modulo (un import * daria una copia)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RN = require("react-native");
    const Text = conTope(RN.Text);
    const TextInput = conTope(RN.TextInput);
    Object.defineProperty(RN, "Text", { value: Text, configurable: true });
    Object.defineProperty(RN, "TextInput", {
      value: TextInput,
      configurable: true,
    });
  } catch {
    // si no se pudo, la app sigue igual (solo sin tope)
  }
}

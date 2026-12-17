/**
 * Informe BI (pages/informe_bi): un tablero de Power BI publicado, embebido.
 * La dirección se lee de la variable de servidor INFORME_BI_URL y solo se
 * acepta si es de Power BI por https.
 */
export function urlInformeBiValida(valor: string | undefined | null): string | null {
  if (!valor) return null;
  try {
    const u = new URL(valor.trim());
    return u.protocol === "https:" && u.hostname === "app.powerbi.com" ? u.toString() : null;
  } catch {
    return null;
  }
}

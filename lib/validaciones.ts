/**
 * Validaciones de los formularios del técnico, con las mismas reglas de la
 * app de FlutterFlow (comment_modal, close_service_modal, create_event_modal).
 * Devuelven el mensaje de error o null.
 */

export const MINIMO_COMENTARIO = 30;

export function validarComentario(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe la descripción.";
  if (t.length < MINIMO_COMENTARIO) {
    return `Sé más específico: escribe al menos ${MINIMO_COMENTARIO} caracteres.`;
  }
  return null;
}

export function validarNombreRecibe(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe el nombre de quien recibe.";
  if (t.length < 10) return "Escribe el nombre completo.";
  if (!/^[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ\s]+$/.test(t)) {
    return "El nombre no puede tener números ni caracteres especiales.";
  }
  return null;
}

export function validarCedula(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe la cédula de quien recibe.";
  if (t.length < 5 || !/^[0-9]+$/.test(t)) {
    return "Escribe una cédula válida, solo con números.";
  }
  return null;
}

// Equivalente a kTextValidatorEmailRegex de FlutterFlow.
const REGEX_CORREO =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

export function validarCorreo(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe el correo de quien recibe.";
  if (!REGEX_CORREO.test(t)) return "Escribe un correo válido.";
  return null;
}

export function validarTelefono(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe el teléfono de quien recibe.";
  if (!/^[-+]?[0-9]+$/.test(t)) return "Escribe un teléfono válido, solo con números.";
  return null;
}

export function validarNombreEvento(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe el nombre del evento.";
  if (t.length < 4) return "Escribe al menos 4 caracteres.";
  if (t.length > 30) return "Escribe máximo 30 caracteres.";
  return null;
}

/** Tamaño máximo de la firma en base64 (un trazo ocupa decenas de KB). */
export const TAMANO_MAXIMO_FIRMA = 700_000;

/**
 * La firma se guarda como en FlutterFlow: PNG en base64, sin el prefijo
 * `data:image/png;base64,`.
 */
export function validarFirma(base64: string): string | null {
  if (!base64) return "Pide a quien recibe que firme.";
  if (base64.length > TAMANO_MAXIMO_FIRMA) return "La firma es demasiado grande. Bórrala y firma de nuevo.";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || !base64.startsWith("iVBORw0KGgo")) {
    return "La firma no es válida. Bórrala y firma de nuevo.";
  }
  return null;
}

/**
 * Traduce el error de una subida a Storage a un mensaje que dice la causa real.
 * Antes cualquier fallo se mostraba como "Revisa tu conexión", aunque hubiera
 * internet (por ejemplo un 400 InvalidKey por la ruta del archivo).
 */

export type FalloSubida = { error: string; transitorio: boolean };

type ErrorStorage = {
  message?: unknown;
  status?: unknown;
  statusCode?: unknown;
  name?: unknown;
};

function comoError(error: unknown): ErrorStorage {
  return error !== null && typeof error === "object" ? (error as ErrorStorage) : {};
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : typeof valor === "number" ? String(valor) : "";
}

/** ¿El fallo fue de red (no hubo respuesta del servidor)? */
export function esFalloDeRed(error: unknown): boolean {
  const e = comoError(error);
  if (typeof e.status === "number" && e.status > 0) return false;
  if (e.name === "StorageUnknownError") return true;
  const mensaje = (texto(e.message) || (typeof error === "string" ? error : "")).toLowerCase();
  return (
    error instanceof TypeError ||
    /failed to fetch|fetch failed|networkerror|network error|network request failed|load failed|econn|etimedout|enotfound|timeout/.test(
      mensaje,
    )
  );
}

export function describirFalloSubida(nombre: string, error: unknown): FalloSubida {
  const archivo = `"${nombre}"`;
  if (esFalloDeRed(error)) {
    return {
      error: `No se pudo subir ${archivo} porque no hubo respuesta del servidor. Revisa tu conexión; se reintentará.`,
      transitorio: true,
    };
  }
  const e = comoError(error);
  const estado = typeof e.status === "number" ? e.status : Number(texto(e.status)) || 0;
  const codigo = texto(e.statusCode);
  const detalle = texto(e.message);
  const clave = `${codigo} ${detalle}`.toLowerCase();

  if (codigo === "InvalidKey" || clave.includes("invalid key")) {
    return {
      error: `No se pudo subir ${archivo}: el servidor rechazó el nombre de la carpeta o del archivo (clave no válida). Avisa al administrador.`,
      transitorio: false,
    };
  }
  if (estado === 413 || clave.includes("too large") || clave.includes("maximum allowed size") || clave.includes("entitytoolarge")) {
    return { error: `No se pudo subir ${archivo}: el archivo supera el tamaño permitido (50 MB).`, transitorio: false };
  }
  if (estado === 415 || clave.includes("mime type") || clave.includes("invalidmimetype")) {
    return { error: `No se pudo subir ${archivo}: el tipo de archivo no está permitido.`, transitorio: false };
  }
  if (estado === 401 || clave.includes("jwt") || clave.includes("unauthorized") && estado === 401) {
    return {
      error: `No se pudo subir ${archivo}: tu sesión venció. Vuelve a iniciar sesión y pulsa "Sincronizar ahora".`,
      transitorio: false,
    };
  }
  if (estado === 403 || clave.includes("row-level security") || clave.includes("accessdenied")) {
    return {
      error: `No se pudo subir ${archivo}: tu usuario no tiene permiso para guardar archivos en el servidor. Avisa al administrador.`,
      transitorio: false,
    };
  }
  if (estado === 409 || clave.includes("already exists") || clave.includes("duplicate")) {
    return { error: `No se pudo subir ${archivo}: ya existe un archivo con ese nombre en el servidor.`, transitorio: false };
  }
  if (estado === 429) {
    return { error: `No se pudo subir ${archivo}: el servidor recibió demasiadas solicitudes. Se reintentará.`, transitorio: true };
  }
  if (estado >= 500) {
    return {
      error: `No se pudo subir ${archivo}: el servidor de archivos respondió con un error (${estado}). Se reintentará.`,
      transitorio: true,
    };
  }
  const razon = detalle || codigo || (estado ? `código ${estado}` : "error desconocido");
  return {
    error: `No se pudo subir ${archivo}: el servidor respondió "${razon}"${estado ? ` (${estado})` : ""}.`,
    transitorio: estado === 0,
  };
}

/**
 * ¿Storage respondió que el objeto ya existe? Pasa al reintentar una subida
 * sin upsert cuya respuesta se perdió: la ruta es estable, así que el objeto
 * guardado es el mismo archivo y se puede dar por subido.
 */
export function esArchivoYaExistente(error: unknown): boolean {
  const e = comoError(error);
  const estado = typeof e.status === "number" ? e.status : Number(texto(e.status)) || 0;
  const clave = (texto(e.statusCode) + " " + texto(e.message)).toLowerCase();
  return estado === 409 || clave.includes("duplicate") || clave.includes("already exists");
}

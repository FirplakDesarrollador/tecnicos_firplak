/**
 * Lectura segura de archivos adjuntos.
 *
 * En iPhone (Safari / app instalada) el File que entrega el selector de la
 * galería apunta a una copia temporal. Si ese File se guarda tal cual en
 * IndexedDB y se sube más tarde, la copia puede ya no existir y el Blob se lee
 * vacío: Storage respondía 400 "No content provided" con los videos .MOV.
 * Por eso los bytes se leen a memoria en el momento de adjuntar y se guardan
 * como ArrayBuffer.
 */

const TIPOS_POR_EXTENSION: Record<string, string> = {
  mov: "video/quicktime",
  qt: "video/quicktime",
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  "3gp": "video/3gpp",
  webm: "video/webm",
  hevc: "video/quicktime",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};

/** Tipo MIME del archivo. iOS a veces entrega los .MOV con el tipo vacío. */
export function tipoContenido(nombre: string, tipo: string | null | undefined): string {
  const limpio = (tipo ?? "").trim().toLowerCase();
  if (limpio && limpio !== "application/octet-stream") return limpio;
  const ext = nombre.toLowerCase().split(".").pop() ?? "";
  return TIPOS_POR_EXTENSION[ext] ?? (limpio || "application/octet-stream");
}

export type BytesLeidos = { ok: true; datos: ArrayBuffer } | { ok: false; motivo: "vacio" | "ilegible" };

/** Lee todo el contenido del archivo. Falla si quedó vacío o no se puede leer. */
export async function leerBytesArchivo(archivo: Blob): Promise<BytesLeidos> {
  try {
    const datos = await archivo.arrayBuffer();
    return datos.byteLength > 0 ? { ok: true, datos } : { ok: false, motivo: "vacio" };
  } catch {
    return { ok: false, motivo: "ilegible" };
  }
}

/** Copia en memoria del archivo (un Blob que ya no depende del archivo temporal del teléfono). */
export async function copiarEnMemoria(archivo: Blob, tipo: string): Promise<Blob | null> {
  const leido = await leerBytesArchivo(archivo);
  return leido.ok ? new Blob([leido.datos], { type: tipo }) : null;
}

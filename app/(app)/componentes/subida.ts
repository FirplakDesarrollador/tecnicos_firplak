/** Subida de archivos al bucket `servicios` desde el navegador, con la sesión del usuario. */
import { createClient } from "@/lib/supabase/client";
import { BUCKET_SERVICIOS, TAMANO_MAXIMO_ARCHIVO, rutaDocumento } from "@/lib/visitas";
import { describirFalloSubida } from "@/lib/errores-subida";
import { leerBytesArchivo, tipoContenido } from "@/lib/archivos";

/** Fotos reducidas a 1280 × 720 como máximo, igual que FlutterFlow. */
const ANCHO_MAXIMO = 1280;
const ALTO_MAXIMO = 720;

export function marcaMicros() {
  return Math.round((performance.timeOrigin + performance.now()) * 1000);
}

export async function reducirImagen(archivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, ANCHO_MAXIMO / bitmap.width, ALTO_MAXIMO / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolver, rechazar) =>
    canvas.toBlob((b) => (b ? resolver(b) : rechazar(new Error("imagen"))), "image/jpeg", 0.85),
  );
}


export type ArchivoSubido = { url: string; nombre: string };

/**
 * Sube fotos (reducidas) o PDF a `{consecutivo}/documentos/`, como el
 * componente de adjuntos de FlutterFlow. Devuelve los que alcanzaron a subir
 * y el primer error, si hubo.
 */
export async function subirArchivos(
  consecutivo: string,
  archivos: File[],
): Promise<{ subidos: ArchivoSubido[]; error: string | null }> {
  const supabase = createClient();
  const subidos: ArchivoSubido[] = [];
  try {
    for (const [i, archivo] of archivos.entries()) {
      const esImagen = archivo.type.startsWith("image/");
      if (!esImagen && archivo.size > TAMANO_MAXIMO_ARCHIVO) throw new Error(`"${archivo.name}" pesa más de 50 MB.`);
      const tipo = esImagen ? "image/jpeg" : tipoContenido(archivo.name, archivo.type);
      // Bytes en memoria y cuerpo directo (no FormData): evita el 400 "No content provided" de iPhone.
      const leido = await leerBytesArchivo(esImagen ? await reducirImagen(archivo) : archivo);
      if (!leido.ok) throw new Error(`No se pudo leer "${archivo.name}" (llegó vacío). Vuelve a elegirlo desde la galería.`);
      const cuerpo = leido.datos;
      if (cuerpo.byteLength > TAMANO_MAXIMO_ARCHIVO) throw new Error(`"${archivo.name}" pesa más de 50 MB.`);
      const nombre = esImagen ? archivo.name.replace(/\.[^.]+$/, "") + ".jpg" : archivo.name;
      const ruta = rutaDocumento(consecutivo, nombre, {
        indice: archivos.length > 1 ? i : undefined,
        marcaMicros: marcaMicros(),
      });
      const { error } = await supabase.storage
        .from(BUCKET_SERVICIOS)
        .upload(ruta, cuerpo, { contentType: tipo, upsert: false });
      if (error) throw new Error(describirFalloSubida(archivo.name, error).error);
      subidos.push({ url: supabase.storage.from(BUCKET_SERVICIOS).getPublicUrl(ruta).data.publicUrl, nombre: archivo.name });
    }
    return { subidos, error: null };
  } catch (e) {
    return { subidos, error: e instanceof Error && e.message !== "imagen" ? e.message : "No se pudo leer el archivo." };
  }
}

"use client";

import { createClient } from "@/lib/supabase/client";
import { BUCKET_SERVICIOS, rutaDocumento, TAMANO_MAXIMO_ARCHIVO } from "@/lib/visitas";
import { leerBytesArchivo, tipoContenido } from "@/lib/archivos";
import { describirFalloSubida, esArchivoYaExistente } from "@/lib/errores-subida";
import {
  agregarDefecto,
  crearEvento,
  eliminarEvento,
  finalizarVisita,
  guardarComentario,
  iniciarVisita,
  quitarDefecto,
  reprogramarVisita,
  type ResultadoAccion,
} from "@/app/(app)/mi-agenda/acciones";
import { marcaEstable, type Operacion } from "./tipos";
import type { EntradaSubida, ResultadoPaso, ResultadoSubida, TransporteSync } from "./sincronizar";

function adaptar(r: ResultadoAccion): ResultadoPaso {
  if (r.ok) return { ok: true, idRemoto: r.id };
  return { ok: false, error: r.error, transitorio: r.transitorio === true };
}

function falloRed(error: unknown): ResultadoPaso {
  const mensaje = error instanceof Error && error.message ? error.message : "No pudimos contactar el servidor.";
  return { ok: false, error: mensaje, transitorio: true };
}

export function crearTransporteServidor(): TransporteSync {
  return {
    async iniciarVisita(op) {
      try {
        return adaptar(await iniciarVisita(op.visitaId));
      } catch (error) {
        return falloRed(error);
      }
    },
    async subirArchivo(entrada) {
      return subir(entrada);
    },
    async guardarComentario(op, documentos) {
      try {
        return adaptar(
          await guardarComentario({
            visitaId: op.visitaId,
            tipo: op.tipoComentario,
            contenido: op.contenido,
            documentos,
          }),
        );
      } catch (error) {
        return falloRed(error);
      }
    },
    async agregarDefecto(op) {
      try {
        return adaptar(await agregarDefecto(op.visitaId, op.defectoId));
      } catch (error) {
        return falloRed(error);
      }
    },
    async quitarDefecto(op) {
      try {
        return adaptar(await quitarDefecto(op.visitaId, op.defectoId));
      } catch (error) {
        return falloRed(error);
      }
    },
    async finalizarVisita(op, firmaBase64) {
      try {
        return adaptar(
          await finalizarVisita({
            visitaId: op.visitaId,
            entregaParcial: op.entregaParcial,
            nombre: op.nombre,
            cedula: op.cedula,
            correo: op.correo,
            telefono: op.telefono,
            firmaBase64,
            proximaFecha: op.proximaFecha,
            proximaHoraInicio: op.proximaHoraInicio,
            proximaMinutoInicio: op.proximaMinutoInicio,
            proximaHoraFin: op.proximaHoraFin,
            proximaMinutoFin: op.proximaMinutoFin,
          }),
        );
      } catch (error) {
        return falloRed(error);
      }
    },
    async crearEvento(op) {
      try {
        const inicio = partir(op.inicio);
        const fin = partir(op.fin);
        if (!inicio || !fin) return { ok: false, error: "El evento no tiene una fecha válida.", transitorio: false };
        return adaptar(
          await crearEvento({
            nombre: op.nombre,
            recurrente: op.recurrente,
            fechaInicio: inicio.fecha,
            fechaFin: op.recurrente ? fin.fecha : null,
            horaInicio: inicio.hora,
            minutoInicio: inicio.minuto,
            horaFin: fin.hora,
            minutoFin: fin.minuto,
            dias: op.dias,
          }),
        );
      } catch (error) {
        return falloRed(error);
      }
    },
    async reprogramarVisita(op) {
      try {
        return adaptar(
          await reprogramarVisita({
            visitaId: op.visitaId,
            motivo: op.motivo,
            observacion: op.observacion,
            fecha: op.fecha,
            horaInicio: op.horaInicio,
            minutoInicio: op.minutoInicio,
            horaFin: op.horaFin,
            minutoFin: op.minutoFin,
          }),
        );
      } catch (error) {
        return falloRed(error);
      }
    },
    async eliminarEvento(visitaId, fecha) {
      try {
        return adaptar(await eliminarEvento(visitaId, fecha ?? null));
      } catch (error) {
        return falloRed(error);
      }
    },
  };
}

async function subir(entrada: EntradaSubida): Promise<ResultadoSubida> {
  try {
    if (entrada.bytes.size > TAMANO_MAXIMO_ARCHIVO) {
      return {
        ok: false,
        error: `"${entrada.nombre}" pesa más de 50 MB. Quítalo y adjunta uno más liviano.`,
        transitorio: false,
      };
    }
    const supabase = createClient();
    const ruta = rutaDocumento(entrada.consecutivo, entrada.nombre, {
      esVideo: entrada.clase === "video",
      indice: entrada.indice,
      marcaMicros: entrada.marcaMicros,
    });
    // Sin upsert: el upsert hace INSERT ... ON CONFLICT DO UPDATE ... RETURNING,
    // y el RETURNING exige una política SELECT sobre storage.objects que el
    // bucket servicios no tiene para los técnicos (403 RLS). La ruta es estable
    // por operación y archivo, así que si ya existe es el mismo archivo de un
    // intento anterior: se toma como subido. Es igual que la app FlutterFlow.
    // Se sube el contenido como ArrayBuffer (cuerpo directo), no como Blob: con
    // un Blob, storage-js arma un FormData y, si el archivo guardado en el
    // iPhone quedó vacío, Storage responde 400 "No content provided".
    const leido = await leerBytesArchivo(entrada.bytes);
    if (!leido.ok) {
      return {
        ok: false,
        error: `No se pudo subir "${entrada.nombre}": el archivo quedó vacío en este dispositivo (pasa en iPhone con videos guardados sin conexión). Quítalo de este cambio y vuelve a adjuntarlo desde la galería.`,
        transitorio: false,
      };
    }
    const { error } = await supabase.storage.from(BUCKET_SERVICIOS).upload(ruta, leido.datos, {
      contentType: entrada.clase === "imagen" ? "image/jpeg" : tipoContenido(entrada.nombre, entrada.tipo),
      upsert: false,
    });
    if (error && !esArchivoYaExistente(error)) return { ok: false, ...describirFalloSubida(entrada.nombre, error) };
    const { data } = supabase.storage.from(BUCKET_SERVICIOS).getPublicUrl(ruta);
    return { ok: true, url: data.publicUrl };
  } catch (error) {
    return { ok: false, ...describirFalloSubida(entrada.nombre, error) };
  }
}

function partir(texto: string): { fecha: string; hora: number; minuto: number } | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(texto);
  if (!m) return null;
  return { fecha: m[1], hora: Number(m[2]), minuto: Number(m[3]) };
}

/** La marca viaja en la ruta; se deja exportada para que el transporte y las pruebas coincidan. */
export function marcaDe(opId: string, archivoId: string): number {
  return marcaEstable(opId, archivoId);
}

export type { Operacion };

"use client";

import { createClient } from "@/lib/supabase/client";
import { BUCKET_SERVICIOS, rutaDocumento, TAMANO_MAXIMO_ARCHIVO } from "@/lib/visitas";
import { describirFalloSubida, esArchivoYaExistente } from "@/lib/errores-subida";
import {
  agregarDefecto,
  crearEvento,
  eliminarEvento,
  finalizarVisita,
  guardarComentario,
  iniciarVisita,
  quitarDefecto,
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
    async eliminarEvento(visitaId) {
      try {
        return adaptar(await eliminarEvento(visitaId));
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
    const { error } = await supabase.storage.from(BUCKET_SERVICIOS).upload(ruta, entrada.bytes, {
      contentType: entrada.clase === "imagen" ? "image/jpeg" : entrada.tipo || undefined,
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

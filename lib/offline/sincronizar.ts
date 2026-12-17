/**
 * Sube la cola en orden. Si un paso falla, se detiene: lo que sigue espera y
 * lo ya guardado en el dispositivo no se borra. Un reintento continúa desde
 * el avance (archivos que sí alcanzaron a subir).
 */
import { rutaDocumento } from "@/lib/visitas";
import { marcaEstable, idsArchivos, type ArchivoGuardado, type ItemCola, type Operacion } from "./tipos";

export type ResultadoPaso =
  | { ok: true; idRemoto?: number }
  | { ok: false; error: string; transitorio: boolean };

export type ResultadoSubida =
  | { ok: true; url: string }
  | { ok: false; error: string; transitorio: boolean };

export type EntradaSubida = {
  consecutivo: string;
  nombre: string;
  tipo: string;
  clase: "imagen" | "video" | "pdf";
  bytes: Blob;
  marcaMicros: number;
  indice?: number;
};

export interface TransporteSync {
  iniciarVisita(op: Extract<Operacion, { tipo: "iniciar_visita" }>): Promise<ResultadoPaso>;
  subirArchivo(entrada: EntradaSubida): Promise<ResultadoSubida>;
  guardarComentario(
    op: Extract<Operacion, { tipo: "guardar_comentario" }>,
    documentos: string[],
  ): Promise<ResultadoPaso>;
  agregarDefecto(op: Extract<Operacion, { tipo: "agregar_defecto" }>): Promise<ResultadoPaso>;
  quitarDefecto(op: Extract<Operacion, { tipo: "quitar_defecto" }>): Promise<ResultadoPaso>;
  finalizarVisita(
    op: Extract<Operacion, { tipo: "finalizar_visita" }>,
    firmaBase64: string,
  ): Promise<ResultadoPaso>;
  crearEvento(op: Extract<Operacion, { tipo: "crear_evento" }>): Promise<ResultadoPaso>;
  eliminarEvento(visitaId: number): Promise<ResultadoPaso>;
}

export type ExtraCompletado = { idRemoto?: number; urls?: string[] };

export type InformeSync = {
  completados: { item: ItemCola; extra: ExtraCompletado }[];
  error: string | null;
  transitorio: boolean;
};

export async function sincronizarCola(opts: {
  items: ItemCola[];
  transporte: TransporteSync;
  leerArchivo: (id: string) => Promise<ArchivoGuardado | null>;
  guardarItem: (item: ItemCola) => Promise<void>;
  enLinea: () => boolean;
  mapaEventos: Record<string, number>;
}): Promise<InformeSync> {
  const completados: InformeSync["completados"] = [];
  const mapa = { ...opts.mapaEventos };

  for (const original of opts.items) {
    if (!opts.enLinea()) {
      return { completados, error: "Sin conexión. Los cambios siguen en este dispositivo.", transitorio: true };
    }
    let item = original;
    const resultado = await ejecutar(item, opts, mapa, (siguiente) => {
      item = siguiente;
    });
    if (!resultado.ok) {
      const fallido: ItemCola = {
        ...item,
        intentos: item.intentos + 1,
        ultimoError: resultado.error,
      };
      await opts.guardarItem(fallido);
      return { completados, error: resultado.error, transitorio: resultado.transitorio };
    }
    if (item.operacion.tipo === "crear_evento" && resultado.extra.idRemoto) {
      mapa[item.operacion.clave] = resultado.extra.idRemoto;
      item = {
        ...item,
        avance: { ...item.avance, eventoIdRemoto: resultado.extra.idRemoto },
        ultimoError: null,
      };
      await opts.guardarItem(item);
    }
    completados.push({ item, extra: resultado.extra });
  }
  return { completados, error: null, transitorio: false };
}

async function ejecutar(
  item: ItemCola,
  opts: {
    transporte: TransporteSync;
    leerArchivo: (id: string) => Promise<ArchivoGuardado | null>;
    guardarItem: (item: ItemCola) => Promise<void>;
    mapaEventos: Record<string, number>;
  },
  mapa: Record<string, number>,
  actualizar: (item: ItemCola) => void,
): Promise<{ ok: true; extra: ExtraCompletado } | { ok: false; error: string; transitorio: boolean }> {
  const op = item.operacion;
  switch (op.tipo) {
    case "iniciar_visita":
      return adaptar(await opts.transporte.iniciarVisita(op));
    case "guardar_comentario":
      return subirYComentar(item, op, opts, actualizar);
    case "agregar_defecto":
      return adaptar(await opts.transporte.agregarDefecto(op));
    case "quitar_defecto":
      return adaptar(await opts.transporte.quitarDefecto(op));
    case "finalizar_visita": {
      const archivo = await opts.leerArchivo(op.firmaArchivoId);
      if (!archivo) {
        return { ok: false, error: "No está la firma en este dispositivo. No se envió el cierre.", transitorio: false };
      }
      const firma = (await archivo.blob.text()).trim();
      return adaptar(await opts.transporte.finalizarVisita(op, firma));
    }
    case "crear_evento": {
      if (item.avance.eventoIdRemoto) return { ok: true, extra: { idRemoto: item.avance.eventoIdRemoto } };
      const paso = await opts.transporte.crearEvento(op);
      if (!paso.ok) return paso;
      return { ok: true, extra: { idRemoto: paso.idRemoto } };
    }
    case "eliminar_evento": {
      let id = op.visitaId;
      if (id < 0) {
        const remoto = op.claveCreacion ? mapa[op.claveCreacion] : undefined;
        if (!remoto) {
          return {
            ok: false,
            error: "El evento todavía no tiene id en el servidor. Se reintentará.",
            transitorio: true,
          };
        }
        id = remoto;
      }
      return adaptar(await opts.transporte.eliminarEvento(id));
    }
    default:
      return { ok: false, error: "Operación no reconocida.", transitorio: false };
  }
}

async function subirYComentar(
  item: ItemCola,
  op: Extract<Operacion, { tipo: "guardar_comentario" }>,
  opts: {
    transporte: TransporteSync;
    leerArchivo: (id: string) => Promise<ArchivoGuardado | null>;
    guardarItem: (item: ItemCola) => Promise<void>;
  },
  actualizar: (item: ItemCola) => void,
): Promise<{ ok: true; extra: ExtraCompletado } | { ok: false; error: string; transitorio: boolean }> {
  const subidos = [...(item.avance.archivosSubidos ?? [])];
  for (const [indice, archivo] of op.archivos.entries()) {
    const previo = subidos.find((s) => s.archivoId === archivo.id);
    if (previo) continue;
    const guardado = await opts.leerArchivo(archivo.id);
    if (!guardado) {
      return {
        ok: false,
        error: `Falta el archivo "${archivo.nombre}" en este dispositivo.`,
        transitorio: false,
      };
    }
    const subida = await opts.transporte.subirArchivo({
      consecutivo: op.consecutivo,
      nombre: archivo.nombre,
      tipo: archivo.tipo,
      clase: archivo.clase,
      bytes: guardado.blob,
      marcaMicros: marcaEstable(item.id, archivo.id),
      indice: op.archivos.length > 1 ? indice : undefined,
    });
    if (!subida.ok) return subida;
    subidos.push({ archivoId: archivo.id, url: subida.url });
    const conAvance: ItemCola = { ...item, avance: { ...item.avance, archivosSubidos: subidos }, ultimoError: null };
    await opts.guardarItem(conAvance);
    actualizar(conAvance);
  }
  const urls = op.archivos.map((archivo) => subidos.find((s) => s.archivoId === archivo.id)?.url ?? "");
  if (urls.some((url) => url === "")) {
    return { ok: false, error: "Faltó la dirección de un archivo subido.", transitorio: true };
  }
  const guardado = await opts.transporte.guardarComentario(op, urls);
  if (!guardado.ok) return guardado;
  return { ok: true, extra: { urls } };
}

function adaptar(paso: ResultadoPaso): { ok: true; extra: ExtraCompletado } | { ok: false; error: string; transitorio: boolean } {
  if (!paso.ok) return paso;
  return { ok: true, extra: { idRemoto: paso.idRemoto } };
}

/** Ruta que usará el transporte real. Sirve para comprobar que el reintento no cambia de objeto. */
export function rutaEstable(
  consecutivo: string,
  opId: string,
  archivo: { id: string; nombre: string; clase: "imagen" | "video" | "pdf" },
  indice: number | undefined,
): string {
  return rutaDocumento(consecutivo, archivo.nombre, {
    esVideo: archivo.clase === "video",
    indice,
    marcaMicros: marcaEstable(opId, archivo.id),
  });
}

export function archivosDe(op: Operacion): string[] {
  return idsArchivos(op);
}

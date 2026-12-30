/**
 * Sube la cola en orden. Si un paso falla, se detiene: lo que sigue espera y
 * lo ya guardado en el dispositivo no se borra. Un reintento continúa desde
 * el avance (archivos que sí alcanzaron a subir).
 */
import { rutaDocumento } from "@/lib/visitas";
import { marcaEstable, idsArchivos, visitaDeOperacion, type ArchivoGuardado, type ItemCola, type Operacion } from "./tipos";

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
  /** Con fecha, libera solo ese día de una serie recurrente. */
  eliminarEvento(visitaId: number, fecha?: string | null): Promise<ResultadoPaso>;
  reprogramarVisita(op: Extract<Operacion, { tipo: "reprogramar_visita" }>): Promise<ResultadoPaso>;
}

type Fallo = { ok: false; error: string; transitorio: boolean; archivoId?: string };

/** Visitas que toca una operación: si una falla sin remedio, las siguientes de esas visitas esperan. */
/** Clave del mapa de ids para un tramo de serie creado al partirla en el dispositivo. */
export function claveLocal(idLocal: number): string {
  return "local:" + idLocal;
}

export function visitasDe(op: Operacion): number[] {
  if (op.tipo === "reprogramar_visita") return [op.visitaId, op.idLocal];
  if (op.tipo === "finalizar_visita" && op.idLocalNueva) return [op.visitaId, op.idLocalNueva];
  return [visitaDeOperacion(op)];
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
  // Un error que no se arregla reintentando (p. ej. un video vacío) ya no
  // detiene toda la cola: solo esperan los cambios de esa misma visita.
  const bloqueadas = new Set<number>();
  let primerError: string | null = null;

  for (const original of opts.items) {
    if (!opts.enLinea()) {
      return {
        completados,
        error: primerError ?? "Sin conexión. Los cambios siguen en este dispositivo.",
        transitorio: primerError === null,
      };
    }
    const visitas = visitasDe(original.operacion);
    if (visitas.some((v) => bloqueadas.has(v))) continue;
    let item = original;
    const resultado = await ejecutar(item, opts, mapa, (siguiente) => {
      item = siguiente;
    });
    if (!resultado.ok) {
      const fallido: ItemCola = {
        ...item,
        intentos: item.intentos + 1,
        ultimoError: resultado.error,
        bloqueado: !resultado.transitorio,
        archivoFallido: resultado.archivoId ?? null,
      };
      await opts.guardarItem(fallido);
      if (resultado.transitorio) {
        return { completados, error: primerError ?? resultado.error, transitorio: primerError === null };
      }
      primerError ??= resultado.error;
      for (const v of visitas) bloqueadas.add(v);
      continue;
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
  return { completados, error: primerError, transitorio: false };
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
): Promise<{ ok: true; extra: ExtraCompletado } | Fallo> {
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
      if (item.avance.visitaIdRemota) return { ok: true, extra: { idRemoto: item.avance.visitaIdRemota } };
      const archivo = await opts.leerArchivo(op.firmaArchivoId);
      if (!archivo) {
        return { ok: false, error: "No está la firma en este dispositivo. No se envió el cierre.", transitorio: false };
      }
      const firma = (await archivo.blob.text()).trim();
      const paso = await opts.transporte.finalizarVisita(op, firma);
      if (!paso.ok) return paso;
      if (paso.idRemoto) {
        const conAvance: ItemCola = { ...item, avance: { ...item.avance, visitaIdRemota: paso.idRemoto }, ultimoError: null };
        await opts.guardarItem(conAvance);
        actualizar(conAvance);
      }
      return { ok: true, extra: { idRemoto: paso.idRemoto } };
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
        const remoto =
          (op.claveCreacion ? mapa[op.claveCreacion] : undefined) ?? mapa[claveLocal(op.visitaId)];
        if (!remoto) {
          return {
            ok: false,
            error: "El evento todavía no tiene id en el servidor. Se reintentará.",
            transitorio: true,
          };
        }
        id = remoto;
      }
      const paso = adaptar(await opts.transporte.eliminarEvento(id, op.fecha ?? null));
      if (paso.ok && op.fecha && op.idLocalNuevo && paso.extra.idRemoto) {
        mapa[claveLocal(op.idLocalNuevo)] = paso.extra.idRemoto;
      }
      return paso;
    }
    case "reprogramar_visita": {
      if (item.avance.visitaIdRemota) return { ok: true, extra: { idRemoto: item.avance.visitaIdRemota } };
      const paso = await opts.transporte.reprogramarVisita(op);
      if (!paso.ok) return paso;
      if (paso.idRemoto) {
        const conAvance: ItemCola = { ...item, avance: { ...item.avance, visitaIdRemota: paso.idRemoto }, ultimoError: null };
        await opts.guardarItem(conAvance);
        actualizar(conAvance);
      }
      return { ok: true, extra: { idRemoto: paso.idRemoto } };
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
): Promise<{ ok: true; extra: ExtraCompletado } | Fallo> {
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
        archivoId: archivo.id,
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
    if (!subida.ok) return { ...subida, archivoId: subida.transitorio ? undefined : archivo.id };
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

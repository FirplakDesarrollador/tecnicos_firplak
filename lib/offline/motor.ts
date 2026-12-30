/**
 * Encola un cambio en el almacén local y, cuando hay red, lo sube en orden.
 * La interfaz llama estas funciones; los tests usan el almacén en memoria.
 */
import { aplicarOperacion, compactarCola, debeIntegrar, fusionarAgenda, fusionarDefectos, fusionarFirma, fusionarVisitas } from "./aplicar";
import type { AlmacenOffline } from "./almacen";
import { preparar, type EntradaLocal, type Preparado } from "./preparar";
import { archivosDe, claveLocal, sincronizarCola, type ExtraCompletado, type TransporteSync } from "./sincronizar";
import {
  idsArchivos,
  type ArchivoGuardado,
  type DefectoLocal,
  type ItemCola,
  type SesionLocal,
  type TecnicoLocal,
} from "./tipos";
import type { Visita } from "@/lib/visitas";

export type ResultadoLocal =
  | { ok: true; mensaje: string; calidad?: boolean }
  | { ok: false; error: string; cruces?: string[] };

const HORA_MS = 60 * 60 * 1000;

let serie: Promise<unknown> = Promise.resolve();

function enSerie<T>(tarea: () => Promise<T>): Promise<T> {
  const corre = serie.then(tarea, tarea);
  serie = corre.then(
    () => undefined,
    () => undefined,
  );
  return corre;
}

export function encolarEntrada(
  almacen: AlmacenOffline,
  entrada: EntradaLocal,
  tecnico: TecnicoLocal,
  opciones: { ahora?: number; catalogoIds?: number[]; nuevoId?: () => string } = {},
): Promise<ResultadoLocal> {
  return enSerie(() => encolar(almacen, entrada, tecnico, opciones));
}

async function encolar(
  almacen: AlmacenOffline,
  entrada: EntradaLocal,
  tecnico: TecnicoLocal,
  opciones: { ahora?: number; catalogoIds?: number[]; nuevoId?: () => string },
): Promise<ResultadoLocal> {
  const snap = await almacen.leerInstantanea(tecnico.id);
  const cola = await almacen.listarCola();
  const listo = preparar(entrada, snap.visitas, tecnico, cola, opciones);
  if (!listo.ok) return listo;
  if (listo.yaEncolada) return { ok: true, mensaje: listo.mensaje, calidad: listo.calidad };

  const cancelada = await cancelarAltaLocal(almacen, snap.tecnicoId, listo, cola);
  if (cancelada) return { ok: true, mensaje: listo.mensaje };

  const siguiente = aplicarOperacion(snap, listo.operacion);
  if (listo.operacion.tipo === "finalizar_visita" && listo.firmaBase64) {
    siguiente.firmas[listo.operacion.visitaId] = listo.firmaBase64;
  }
  const orden = ((await almacen.leerMeta<number>("orden")) ?? 0) + 1;
  await almacen.guardarMeta("orden", orden);
  await almacen.guardarMeta("tecnicoId", tecnico.id);
  const item: ItemCola = {
    id: opciones.nuevoId?.() ?? crypto.randomUUID(),
    orden,
    creadoEn: opciones.ahora ?? Date.now(),
    intentos: 0,
    ultimoError: null,
    avance: {},
    operacion: listo.operacion,
  };
  const archivos = archivosNuevos(listo, opciones.ahora ?? Date.now());
  await almacen.aplicarYEncolar(siguiente, item, archivos);
  return { ok: true, mensaje: listo.mensaje, calidad: listo.calidad };
}

/**
 * Si el evento se creó y se borró sin haber salido del dispositivo, no queda
 * nada por subir.
 */
async function cancelarAltaLocal(
  almacen: AlmacenOffline,
  tecnicoId: number,
  listo: Extract<Preparado, { ok: true }>,
  cola: ItemCola[],
): Promise<boolean> {
  const operacion = listo.operacion;
  if (operacion.tipo !== "eliminar_evento" || !operacion.claveCreacion || operacion.fecha) return false;
  const clave = operacion.claveCreacion;
  const alta = cola.find(
    (item) => item.operacion.tipo === "crear_evento" && item.operacion.clave === clave,
  );
  if (!alta || alta.avance.eventoIdRemoto) return false;
  const snap = await almacen.leerInstantanea(tecnicoId);
  const siguiente = aplicarOperacion(snap, listo.operacion);
  await almacen.reemplazarInstantanea(siguiente);
  await almacen.eliminarItem(alta.id);
  for (const id of idsArchivos(alta.operacion)) await almacen.eliminarArchivo(id);
  return true;
}

function archivosNuevos(listo: Extract<Preparado, { ok: true }>, creadoEn: number): ArchivoGuardado[] {
  if (listo.operacion.tipo !== "finalizar_visita" || !listo.firmaBase64) return [];
  return [
    {
      id: listo.operacion.firmaArchivoId,
      nombre: "firma.png",
      tipo: "text/plain",
      clase: "firma",
      blob: new Blob([listo.firmaBase64], { type: "text/plain" }),
      creadoEn,
    },
  ];
}

export type InformeMotor = {
  completados: number;
  error: string | null;
  transitorio: boolean;
  pendientes: number;
};

export function correrSincronizacion(
  almacen: AlmacenOffline,
  transporte: TransporteSync,
  enLinea: () => boolean,
): Promise<InformeMotor> {
  return enSerie(() => sincronizar(almacen, transporte, enLinea));
}

async function sincronizar(
  almacen: AlmacenOffline,
  transporte: TransporteSync,
  enLinea: () => boolean,
): Promise<InformeMotor> {
  const compactada = compactarCola(await almacen.listarCola());
  for (const id of compactada.quitar) await almacen.eliminarItem(id);
  const mapa = (await almacen.leerMeta<Record<string, number>>("eventos")) ?? {};
  const informe = await sincronizarCola({
    items: compactada.cola,
    transporte,
    leerArchivo: (id) => almacen.leerArchivo(id),
    guardarItem: (item) => almacen.guardarItem(item),
    enLinea,
    mapaEventos: mapa,
  });

  for (const { item, extra } of informe.completados) {
    await alCompletar(almacen, item, extra, mapa);
  }
  if (
    informe.completados.some(
      (c) =>
        c.item.operacion.tipo === "crear_evento" ||
        (c.item.operacion.tipo === "eliminar_evento" && Boolean(c.item.operacion.idLocalNuevo)),
    )
  ) {
    await almacen.guardarMeta("eventos", mapa);
  }
  await limpiarHuerfanos(almacen);
  const pendientes = (await almacen.listarCola()).length;
  return {
    completados: informe.completados.length,
    error: informe.error,
    transitorio: informe.transitorio,
    pendientes,
  };
}

async function alCompletar(
  almacen: AlmacenOffline,
  item: ItemCola,
  extra: ExtraCompletado,
  mapa: Record<string, number>,
): Promise<void> {
  const tecnicoId =
    (await almacen.leerSesion())?.tecnico.id ?? (await almacen.leerMeta<number>("tecnicoId")) ?? undefined;
  if (tecnicoId !== undefined) {
    const snap = await almacen.leerInstantanea(tecnicoId);
    let cambio = false;
    if (item.operacion.tipo === "crear_evento" && extra.idRemoto) {
      mapa[item.operacion.clave] = extra.idRemoto;
      const idLocal = item.operacion.idLocal;
      const idRemoto = extra.idRemoto;
      snap.visitas = snap.visitas.map((visita) => (visita.id === idLocal ? { ...visita, id: idRemoto } : visita));
      const clave = snap.clavesEvento[item.operacion.idLocal];
      delete snap.clavesEvento[item.operacion.idLocal];
      if (clave) snap.clavesEvento[extra.idRemoto] = clave;
      cambio = true;
      const cola = await almacen.listarCola();
      for (const otro of cola) {
        if (otro.id === item.id) continue;
        if (otro.operacion.tipo === "eliminar_evento" && otro.operacion.visitaId === item.operacion.idLocal) {
          await almacen.guardarItem({
            ...otro,
            operacion: { ...otro.operacion, visitaId: extra.idRemoto },
          });
        }
      }
    }
    if (
      item.operacion.tipo === "eliminar_evento" &&
      item.operacion.fecha &&
      item.operacion.idLocalNuevo &&
      extra.idRemoto
    ) {
      // La serie se partió: el tramo posterior ya tiene id en Supabase.
      const idLocal = item.operacion.idLocalNuevo;
      const idRemoto = extra.idRemoto;
      mapa[claveLocal(idLocal)] = idRemoto;
      const yaEsta = snap.visitas.some((visita) => visita.id === idRemoto);
      snap.visitas = yaEsta
        ? snap.visitas.filter((visita) => visita.id !== idLocal)
        : snap.visitas.map((visita) => (visita.id === idLocal ? { ...visita, id: idRemoto } : visita));
      const clave = snap.clavesEvento[idLocal];
      delete snap.clavesEvento[idLocal];
      if (clave) snap.clavesEvento[idRemoto] = clave;
      cambio = true;

      const cola = await almacen.listarCola();
      for (const otro of cola) {
        if (otro.id === item.id) continue;
        if (otro.operacion.tipo === "eliminar_evento" && otro.operacion.visitaId === idLocal) {
          await almacen.guardarItem({
            ...otro,
            operacion: { ...otro.operacion, visitaId: idRemoto },
          });
        }
      }
    }
    if (item.operacion.tipo === "reprogramar_visita" && extra.idRemoto) {
      const idLocal = item.operacion.idLocal;
      const idRemoto = extra.idRemoto;
      const yaEsta = snap.visitas.some((visita) => visita.id === idRemoto);
      snap.visitas = yaEsta
        ? snap.visitas.filter((visita) => visita.id !== idLocal)
        : snap.visitas.map((visita) => (visita.id === idLocal ? { ...visita, id: idRemoto } : visita));
      cambio = true;
    }
    if (item.operacion.tipo === "finalizar_visita" && item.operacion.idLocalNueva && extra.idRemoto) {
      const idLocal = item.operacion.idLocalNueva;
      const idRemoto = extra.idRemoto;
      const yaEsta = snap.visitas.some((visita) => visita.id === idRemoto);
      snap.visitas = yaEsta
        ? snap.visitas.filter((visita) => visita.id !== idLocal)
        : snap.visitas.map((visita) => (visita.id === idLocal ? { ...visita, id: idRemoto } : visita));
      cambio = true;
    }
    if (item.operacion.tipo === "guardar_comentario" && extra.urls) {
      const op = item.operacion;
      const urls = extra.urls;
      snap.visitas = snap.visitas.map((visita) => {
        if (visita.id !== op.visitaId) return visita;
        if (op.tipoComentario === "diagnostico_servicio") {
          return { ...visita, documentos_diagnostico: urls };
        }
        return { ...visita, documentos_trabajo_realizado: urls };
      });
      cambio = true;
    }
    if (cambio) await almacen.reemplazarInstantanea(snap);
  }
  for (const id of archivosDe(item.operacion)) await almacen.eliminarArchivo(id);
  await almacen.eliminarItem(item.id);
}

/**
 * Quita de la cola un cambio que no se puede subir (por ejemplo, un video que
 * quedó vacío en el iPhone), para que no siga bloqueando. Lo que ese cambio
 * había puesto en la copia local se corrige con la próxima carga del servidor.
 */
export function descartarItem(almacen: AlmacenOffline, itemId: string): Promise<boolean> {
  return enSerie(async () => {
    const item = (await almacen.listarCola()).find((i) => i.id === itemId);
    if (!item) return false;
    await almacen.eliminarItem(item.id);
    for (const id of idsArchivos(item.operacion)) await almacen.eliminarArchivo(id);
    await almacen.guardarMeta("ultimaIntegracion", null);
    return true;
  });
}

/** Quita del comentario el archivo que el servidor rechazó y deja el resto listo para reintentar. */
export function quitarArchivoFallido(almacen: AlmacenOffline, itemId: string): Promise<boolean> {
  return enSerie(async () => {
    const item = (await almacen.listarCola()).find((i) => i.id === itemId);
    if (!item || item.operacion.tipo !== "guardar_comentario" || !item.archivoFallido) return false;
    const archivoId = item.archivoFallido;
    const operacion = { ...item.operacion, archivos: item.operacion.archivos.filter((a) => a.id !== archivoId) };
    await almacen.guardarItem({
      ...item,
      operacion,
      avance: {
        ...item.avance,
        archivosSubidos: (item.avance.archivosSubidos ?? []).filter((s) => s.archivoId !== archivoId),
      },
      ultimoError: null,
      bloqueado: false,
      archivoFallido: null,
    });
    await almacen.eliminarArchivo(archivoId);
    return true;
  });
}

export async function guardarAdjunto(
  almacen: AlmacenOffline,
  archivo: Omit<ArchivoGuardado, "creadoEn"> & { creadoEn?: number },
): Promise<void> {
  await almacen.guardarArchivo({ ...archivo, creadoEn: archivo.creadoEn ?? Date.now() });
}

export async function integrarAgenda(
  almacen: AlmacenOffline,
  tecnico: TecnicoLocal,
  abiertas: Visita[],
  cargadoEn: number,
): Promise<boolean> {
  return integrar(almacen, tecnico, cargadoEn, async (snap, ops) => fusionarAgenda(snap, abiertas, ops));
}

export async function integrarVisitas(
  almacen: AlmacenOffline,
  tecnico: TecnicoLocal,
  visitas: Visita[],
  cargadoEn: number,
): Promise<boolean> {
  return integrar(almacen, tecnico, cargadoEn, async (snap, ops) => fusionarVisitas(snap, visitas, ops));
}

export async function integrarDetalle(
  almacen: AlmacenOffline,
  tecnico: TecnicoLocal,
  cargadoEn: number,
  detalle: {
    visita: Visita | null;
    defectos?: number[];
    firma?: string | null;
    catalogo?: DefectoLocal[];
  },
): Promise<boolean> {
  return integrar(almacen, tecnico, cargadoEn, async (snap, ops) => {
    let siguiente = detalle.visita ? fusionarVisitas(snap, [detalle.visita], ops) : snap;
    if (detalle.defectos && detalle.visita) {
      siguiente = fusionarDefectos(siguiente, detalle.visita.id, detalle.defectos, ops);
    }
    if (detalle.firma !== undefined && detalle.visita) {
      siguiente = fusionarFirma(siguiente, detalle.visita.id, detalle.firma, ops);
    }
    return siguiente;
  }).then(async (hecho) => {
    if (hecho && detalle.catalogo) await almacen.guardarCatalogo(detalle.catalogo);
    return hecho;
  });
}

async function integrar(
  almacen: AlmacenOffline,
  tecnico: TecnicoLocal,
  cargadoEn: number,
  mezclar: (
    snap: Awaited<ReturnType<AlmacenOffline["leerInstantanea"]>>,
    ops: ItemCola["operacion"][],
  ) => Promise<Awaited<ReturnType<AlmacenOffline["leerInstantanea"]>>>,
): Promise<boolean> {
  return enSerie(() => integrarAhora(almacen, tecnico, cargadoEn, mezclar));
}

async function integrarAhora(
  almacen: AlmacenOffline,
  tecnico: TecnicoLocal,
  cargadoEn: number,
  mezclar: (
    snap: Awaited<ReturnType<AlmacenOffline["leerInstantanea"]>>,
    ops: ItemCola["operacion"][],
  ) => Promise<Awaited<ReturnType<AlmacenOffline["leerInstantanea"]>>>,
): Promise<boolean> {
  const ultima = await almacen.leerMeta<number>("ultimaIntegracion");
  if (!debeIntegrar(cargadoEn, ultima)) return false;
  const snap = await almacen.leerInstantanea(tecnico.id);
  const ops = (await almacen.listarCola()).map((item) => item.operacion);
  const siguiente = await mezclar(snap, ops);
  await almacen.reemplazarInstantanea(siguiente);
  await almacen.guardarMeta("ultimaIntegracion", cargadoEn);
  return true;
}

/** Si entra otra persona, se borra la copia anterior antes de guardar la suya. */
export async function asegurarUsuario(almacen: AlmacenOffline, sesion: SesionLocal): Promise<void> {
  const previa = await almacen.leerSesion();
  if (previa && previa.usuarioAuthId !== sesion.usuarioAuthId) await almacen.limpiar();
  await almacen.guardarSesion(sesion);
}

export async function limpiarHuerfanos(almacen: AlmacenOffline, ahora = Date.now()): Promise<void> {
  const usados = new Set((await almacen.listarCola()).flatMap((item) => idsArchivos(item.operacion)));
  for (const archivo of await almacen.listarArchivos()) {
    if (!usados.has(archivo.id) && ahora - archivo.creadoEn > HORA_MS) {
      await almacen.eliminarArchivo(archivo.id);
    }
  }
}

export { debeIntegrar };

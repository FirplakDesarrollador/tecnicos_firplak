"use client";

/**
 * Acciones que la interfaz llama. Se guardan primero en el dispositivo y, si
 * hay red, se suben a Supabase en orden.
 */
import type { ResultadoAccion } from "@/app/(app)/mi-agenda/acciones";
import type { EntradaEvento, EntradaReprogramacion } from "@/lib/visitas";
import { leerContextoOffline } from "./acciones-servidor";
import { crearAlmacenIdb } from "./idb";
import {
  asegurarUsuario,
  correrSincronizacion,
  descartarItem,
  encolarEntrada,
  guardarAdjunto,
  limpiarHuerfanos,
  quitarArchivoFallido,
} from "./motor";
import { fijarEstadoSync, notificarDatos, type FaseSync } from "./estado";
import { nombreCachePaginas } from "./politica-cache";
import { crearTransporteServidor } from "./transporte-servidor";
import type { ClaseArchivo, ItemCola, ReferenciaArchivo, SesionLocal, TecnicoLocal } from "./tipos";

const almacen = crearAlmacenIdb();
const transporte = crearTransporteServidor();
let refrescar: (() => void) | null = null;
let sincronizando = false;

export function registrarRefresco(fn: () => void): void {
  refrescar = fn;
}

export function almacenLocal() {
  return almacen;
}

export async function prepararSesion(): Promise<SesionLocal | null> {
  const actual = await almacen.leerSesion();
  if (typeof navigator !== "undefined" && !navigator.onLine) return actual;
  try {
    const contexto = await leerContextoOffline();
    if (!contexto) return actual;
    const sesion: SesionLocal = { ...contexto, guardadoEn: Date.now() };
    await asegurarUsuario(almacen, sesion);
    return sesion;
  } catch {
    return actual;
  }
}

async function tecnicoActual(): Promise<TecnicoLocal | null> {
  return (await prepararSesion())?.tecnico ?? null;
}

export async function contarPendientes(): Promise<number> {
  return (await almacen.listarCola()).length;
}

export async function publicarEstado(): Promise<void> {
  const pendientes = await contarPendientes();
  const enLinea = typeof navigator === "undefined" ? true : navigator.onLine;
  const fase: FaseSync = !enLinea
    ? "sin_conexion"
    : sincronizando
      ? "sincronizando"
      : pendientes > 0
        ? "pendiente"
        : "sincronizado";
  fijarEstadoSync({ enLinea, pendientes, fase, error: null });
  notificarDatos();
}

export async function sincronizarAhora(): Promise<void> {
  const enLinea = typeof navigator === "undefined" ? true : navigator.onLine;
  if (!enLinea) {
    fijarEstadoSync({
      enLinea: false,
      fase: "sin_conexion",
      pendientes: await contarPendientes(),
      error: null,
    });
    return;
  }
  if (sincronizando) return;
  sincronizando = true;
  fijarEstadoSync({ enLinea: true, fase: "sincronizando", error: null });
  try {
    const informe = await correrSincronizacion(almacen, transporte, () => navigator.onLine);
    const fase: FaseSync = !navigator.onLine
      ? "sin_conexion"
      : informe.error
        ? "error"
        : informe.pendientes > 0
          ? "pendiente"
          : "sincronizado";
    fijarEstadoSync({
      enLinea: navigator.onLine,
      pendientes: informe.pendientes,
      fase,
      error: informe.error,
    });
    notificarDatos();
    if (informe.completados > 0 && navigator.onLine) refrescar?.();
  } finally {
    sincronizando = false;
  }
}

async function ejecutar(entrada: Parameters<typeof encolarEntrada>[1]): Promise<ResultadoAccion> {
  const tecnico = await tecnicoActual();
  if (!tecnico) return { ok: false, error: "Tu sesión terminó. Vuelve a iniciar sesión." };
  const catalogo = entrada.tipo === "agregar_defecto" ? await almacen.leerCatalogo() : [];
  const resultado = await encolarEntrada(almacen, entrada, tecnico, {
    catalogoIds: catalogo.length > 0 ? catalogo.map((d) => d.id) : undefined,
  });
  if (!resultado.ok) return resultado;
  await publicarEstado();
  if (typeof navigator === "undefined" || navigator.onLine) void sincronizarAhora();
  return resultado;
}

export function iniciarVisitaLocal(visitaId: number): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "iniciar_visita", visitaId });
}

export function guardarComentarioLocal(entrada: {
  visitaId: number;
  tipo: "diagnostico_servicio" | "trabajo_realizado_servicio";
  contenido: string;
  archivos: ReferenciaArchivo[];
}): Promise<ResultadoAccion> {
  return ejecutar({
    tipo: "guardar_comentario",
    visitaId: entrada.visitaId,
    tipoComentario: entrada.tipo,
    contenido: entrada.contenido,
    archivos: entrada.archivos,
  });
}

export function agregarDefectoLocal(visitaId: number, defectoId: number): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "agregar_defecto", visitaId, defectoId });
}

export function quitarDefectoLocal(visitaId: number, defectoId: number): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "quitar_defecto", visitaId, defectoId });
}

export function finalizarVisitaLocal(entrada: {
  visitaId: number;
  entregaParcial: boolean | null;
  nombre: string;
  cedula: string;
  correo: string;
  telefono: string;
  firmaBase64: string;
  proximaFecha?: string | null;
  proximaHoraInicio?: number;
  proximaMinutoInicio?: number;
  proximaHoraFin?: number;
  proximaMinutoFin?: number;
}): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "finalizar_visita", ...entrada });
}

export function crearEventoLocal(evento: EntradaEvento): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "crear_evento", evento });
}

export function reprogramarVisitaLocal(
  entrada: { visitaId: number } & EntradaReprogramacion,
): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "reprogramar_visita", ...entrada });
}

/** Cambios de la cola que fallaron, para mostrarlos con sus opciones. */
export async function listarFallidos(): Promise<ItemCola[]> {
  return (await almacen.listarCola()).filter((item) => item.ultimoError);
}

/** Quita el archivo rechazado de un comentario y reintenta subir el resto. */
export async function quitarArchivoFallidoLocal(itemId: string): Promise<void> {
  await quitarArchivoFallido(almacen, itemId);
  await publicarEstado();
  void sincronizarAhora();
}

/** Descarta un cambio que no se puede subir y sigue con los demás. */
export async function descartarCambioLocal(itemId: string): Promise<void> {
  await descartarItem(almacen, itemId);
  await publicarEstado();
  void sincronizarAhora();
}

export function eliminarEventoLocal(
  visitaId: number,
  opciones: { fecha?: string | null; soloEsteDia?: boolean } = {},
): Promise<ResultadoAccion> {
  return ejecutar({ tipo: "eliminar_evento", visitaId, ...opciones });
}

export async function adjuntarArchivoLocal(entrada: {
  nombre: string;
  tipo: string;
  clase: Exclude<ClaseArchivo, "firma">;
  blob: Blob;
}): Promise<ReferenciaArchivo> {
  const id = crypto.randomUUID();
  await guardarAdjunto(almacen, { id, ...entrada });
  return { id, nombre: entrada.nombre, tipo: entrada.tipo, clase: entrada.clase };
}

export async function quitarAdjuntoLocal(id: string): Promise<void> {
  await almacen.eliminarArchivo(id);
}

export async function limpiarDatosLocales(): Promise<void> {
  await almacen.limpiar();
  if (typeof window !== "undefined" && "caches" in window) {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter((n) => n.startsWith("tecnicos-paginas-")).map((n) => caches.delete(n)));
  }
  navigator.serviceWorker?.controller?.postMessage({ tipo: "limpiar-paginas" });
  document.cookie = "fpk_usuario=; Path=/; Max-Age=0";
  fijarEstadoSync({ pendientes: 0, fase: "sincronizado", error: null });
  notificarDatos();
}

export async function mantenimientoLocal(): Promise<void> {
  await limpiarHuerfanos(almacen);
  await publicarEstado();
}

export { nombreCachePaginas };

"use server";

/**
 * Acciones del detalle del servicio. Escriben las mismas tablas, columnas y
 * valores que `pages/services_details` de FlutterFlow. Cada una comprueba en
 * el servidor el rol, que el servicio esté en el alcance del usuario y el
 * estado del servicio, porque las políticas RLS no lo garantizan.
 */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { obtenerSesion, type Usuario } from "@/lib/datos/sesion";
import { conEquipo, listarVisitasServicio, obtenerServicio } from "@/lib/datos/servicios";
import { aFechaISO, aTextoBase, ahoraBogota } from "@/lib/fechas";
import { ROLES_TECNICOS, puedeVerModulo, rolEn } from "@/lib/permisos";
import {
  MODULOS_DETALLE,
  MINIMO_OBSERVACION,
  puedeAgendar,
  puedeAprobarDirector,
  puedeAprobarLogistica,
  puedeAsignarMac,
  puedeBorrarComentario,
  puedeBorrarServicio,
  puedeCambiarAplicaTecnico,
  puedeCerrar,
  puedeEditarComentario,
  puedeEditarPedido,
  type Servicio,
} from "@/lib/servicios";
import { urlDocumentoValida } from "@/lib/visitas";

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string };

const ERROR_CONEXION = "No pudimos guardar el cambio. Revisa tu conexión e intenta de nuevo.";
const SIN_PERMISO: Resultado = { ok: false, error: "Tu rol no puede hacer esta acción." };
const NO_ENCONTRADO: Resultado = { ok: false, error: "No encontramos el servicio o no está a tu cargo." };

/** Usuario con acceso al detalle y el servicio, si está en su alcance. */
async function contexto(servicioId: number): Promise<{ usuario: Usuario; servicio: Servicio } | Resultado> {
  const sesion = await obtenerSesion();
  if (sesion.estado !== "ok" || !MODULOS_DETALLE.some((m) => puedeVerModulo(sesion.usuario.rol, m))) return SIN_PERMISO;
  if (!Number.isSafeInteger(servicioId) || servicioId <= 0) return NO_ENCONTRADO;
  const r = await obtenerServicio(servicioId, await conEquipo(sesion.usuario));
  if (r.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (!r.datos) return NO_ENCONTRADO;
  return { usuario: sesion.usuario, servicio: r.datos };
}

const esResultado = (x: unknown): x is Resultado => typeof x === "object" && x !== null && "ok" in x;

function refrescar(servicioId: number) {
  revalidatePath(`/servicios/${servicioId}`);
  revalidatePath("/", "layout");
}

/** Fecha como la escribe FlutterFlow en las aprobaciones (`DateTime.toString()`, hora local). */
const fechaAprobacion = () => aTextoBase(ahoraBogota()).replace("T", " ");

export async function actualizarPedido(servicioId: number, numero: string): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeEditarPedido(c.usuario.rol)) return SIN_PERMISO;
  const texto = numero.trim().slice(0, 60);
  const supabase = await createClient();
  const { error } = await supabase.from("Servicios").update({ numero_de_pedido: texto }).eq("id", servicioId);
  if (error) return { ok: false, error: "No se pudo cambiar el pedido." };
  refrescar(servicioId);
  return { ok: true, mensaje: "Pedido actualizado correctamente." };
}

export async function actualizarOrdenVenta(servicioId: number, orden: string): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios")
    .update({ orden_de_venta: orden.trim().slice(0, 60), pedido_digitado: true })
    .eq("id", servicioId);
  if (error) return { ok: false, error: "No se pudo actualizar la orden de venta." };
  refrescar(servicioId);
  return { ok: true, mensaje: "Se actualizó la orden de venta." };
}

export async function cambiarAplicaTecnico(servicioId: number, valor: boolean): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeCambiarAplicaTecnico(c.usuario.rol)) return SIN_PERMISO;
  const visitas = await listarVisitasServicio(servicioId);
  if (visitas.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (visitas.datos.some((v) => v.estado)) return { ok: false, error: "No se puede cambiar con una visita activa." };
  const supabase = await createClient();
  const { error } = await supabase.from("Servicios").update({ aplica_tecnico: valor }).eq("id", servicioId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(servicioId);
  return { ok: true, mensaje: valor ? "El servicio ahora aplica técnico." : "El servicio ya no aplica técnico." };
}

/** "Agendar técnico sin fecha": visita Preagendado (como FlutterFlow). */
export async function agendarSinFecha(servicioId: number, tecnicoId: number): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeAgendar(c.usuario.rol)) return SIN_PERMISO;
  if (!c.servicio.estado) return { ok: false, error: "El servicio está cerrado." };
  const supabase = await createClient();
  const { data: tecnico } = await supabase.from("Usuarios").select("id, rol").eq("id", tecnicoId).maybeSingle();
  if (!tecnico || !rolEn(ROLES_TECNICOS, tecnico.rol)) return { ok: false, error: "Elige un técnico válido." };
  const visitas = await listarVisitasServicio(servicioId);
  if (visitas.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (visitas.datos.some((v) => v.estado && v.nombre === "Preagendado"))
    return { ok: false, error: "Ya hay un técnico preagendado para este servicio." };
  const { error } = await supabase.from("Visitas").insert({
    created_at: new Date().toISOString(),
    tecnico_id: tecnicoId,
    servicio_id: servicioId,
    estado: true,
    nombre: "Preagendado",
    reagendado: false,
    personal: false,
    ocurriendo: false,
    modified_by: c.usuario.id,
    entrega_parcial: false,
    recurrente: false,
  });
  if (error) return { ok: false, error: "No se pudo crear la visita." };
  refrescar(servicioId);
  return { ok: true, mensaje: "Técnico preagendado. La coordinación le pone fecha en Agenda técnicos." };
}

function documentosValidos(documentos: string[], consecutivo: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return documentos.filter((u) => urlDocumentoValida(u, base, consecutivo)).slice(0, 20);
}

async function insertarComentario(
  usuario: Usuario,
  servicio: Servicio,
  tipo: "observacion_general" | "motivo_cancelacion_visita",
  contenido: string,
  documentos: string[],
  visitaId: number | null,
) {
  const supabase = await createClient();
  return supabase.from("Comentarios").insert({
    servicio_id: servicio.id,
    contenido: contenido.trim(),
    documentos: documentosValidos(documentos, servicio.consecutivo),
    visita_id: visitaId,
    tipo,
    usuario_id: usuario.id,
    created_at: aTextoBase(ahoraBogota()),
  });
}

const comentarioCorto = (t: string) => t.trim().length < MINIMO_OBSERVACION;
const ERROR_CORTO: Resultado = {
  ok: false,
  error: `Escribe al menos ${MINIMO_OBSERVACION} caracteres; sé más específico.`,
};

export async function agregarObservacion(servicioId: number, contenido: string, documentos: string[]): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!c.servicio.estado) return { ok: false, error: "El servicio está cerrado." };
  if (comentarioCorto(contenido)) return ERROR_CORTO;
  const { error } = await insertarComentario(c.usuario, c.servicio, "observacion_general", contenido, documentos, null);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(servicioId);
  return { ok: true, mensaje: "Tus comentarios y archivos se guardaron." };
}

/** Cancelar la visita activa: comentario con el motivo y la visita queda reagendada. */
export async function cancelarVisita(servicioId: number, visitaId: number, motivo: string): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!c.servicio.estado) return { ok: false, error: "El servicio está cerrado." };
  if (comentarioCorto(motivo)) return ERROR_CORTO;
  const visitas = await listarVisitasServicio(servicioId);
  if (visitas.error !== null) return { ok: false, error: ERROR_CONEXION };
  const activa = visitas.datos.find((v) => v.estado);
  if (!activa || activa.id !== visitaId) return { ok: false, error: "La visita ya no está activa." };
  const r1 = await insertarComentario(c.usuario, c.servicio, "motivo_cancelacion_visita", motivo, [], visitaId);
  if (r1.error) return { ok: false, error: ERROR_CONEXION };
  const ahora = aTextoBase(ahoraBogota());
  const supabase = await createClient();
  const { error } = await supabase
    .from("Visitas")
    .update({
      reagendado: true,
      estado: false,
      ocurriendo: false,
      modified_by: c.usuario.id,
      fecha_hora_inicio_real: ahora,
      fecha_hora_fin_real: ahora,
    })
    .eq("id", visitaId)
    .eq("servicio_id", servicioId);
  if (error) return { ok: false, error: "No se pudo cancelar la visita." };
  refrescar(servicioId);
  return { ok: true, mensaje: "Visita cancelada." };
}

async function comentarioDelServicio(comentarioId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("Comentarios")
    .select("id, servicio_id, usuario_id")
    .eq("id", comentarioId)
    .maybeSingle();
  return data;
}

export async function editarComentario(comentarioId: number, contenido: string): Promise<Resultado> {
  const fila = await comentarioDelServicio(comentarioId);
  if (!fila) return { ok: false, error: "No encontramos el comentario." };
  const c = await contexto(Number(fila.servicio_id));
  if (esResultado(c)) return c;
  if (!puedeEditarComentario(c.usuario.rol) || Number(fila.usuario_id) !== c.usuario.id || !c.servicio.estado)
    return SIN_PERMISO;
  if (comentarioCorto(contenido)) return ERROR_CORTO;
  const supabase = await createClient();
  const { error } = await supabase.from("Comentarios").update({ contenido: contenido.trim() }).eq("id", comentarioId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(c.servicio.id);
  return { ok: true, mensaje: "Comentario actualizado." };
}

export async function borrarComentario(comentarioId: number): Promise<Resultado> {
  const fila = await comentarioDelServicio(comentarioId);
  if (!fila) return { ok: false, error: "No encontramos el comentario." };
  const c = await contexto(Number(fila.servicio_id));
  if (esResultado(c)) return c;
  if (!puedeBorrarComentario(c.usuario.rol)) return SIN_PERMISO;
  const supabase = await createClient();
  const { error } = await supabase.from("Comentarios").delete().eq("id", comentarioId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(c.servicio.id);
  return { ok: true, mensaje: "El comentario se borró." };
}

/** Cerrar: primero la observación (obligatoria), luego el servicio. */
export async function cerrarServicio(servicioId: number, observacion: string, documentos: string[]): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeCerrar(c.usuario.rol)) return SIN_PERMISO;
  if (!c.servicio.estado) return { ok: false, error: "El servicio ya está cerrado." };
  if (comentarioCorto(observacion)) return ERROR_CORTO;
  const visitas = await listarVisitasServicio(servicioId);
  if (visitas.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (visitas.datos.some((v) => v.estado)) return { ok: false, error: "No se puede cerrar con una visita activa." };
  const r1 = await insertarComentario(c.usuario, c.servicio, "observacion_general", observacion, documentos, null);
  if (r1.error) return { ok: false, error: ERROR_CONEXION };
  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios")
    .update({ cerrado_por: c.usuario.id, estado: false, fecha_cierre: aFechaISO(ahoraBogota()) })
    .eq("id", servicioId);
  if (error) return { ok: false, error: "El servicio NO se pudo cerrar." };
  refrescar(servicioId);
  return { ok: true, mensaje: "El servicio se cerró correctamente." };
}

export async function decidirLogistica(
  servicioId: number,
  aprobar: boolean,
  texto: string,
): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeAprobarLogistica(c.usuario.rol)) return SIN_PERMISO;
  if (c.servicio.aprobacion_logistica?.estado !== "Pendiente")
    return { ok: false, error: "La aprobación de logística ya no está pendiente." };
  const valor = texto.trim().slice(0, 500);
  if (!valor)
    return { ok: false, error: aprobar ? "Escribe el número del documento." : "Escribe la observación del rechazo." };
  const base = { fecha: fechaAprobacion(), usuario: c.usuario.nombre };
  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios")
    .update({
      aprobacion_logistica: aprobar
        ? { estado: "Aprobado", ...base, documento: valor }
        : { estado: "Rechazado", ...base, observacion: valor },
    })
    .eq("id", servicioId);
  if (error) return { ok: false, error: "No se pudo realizar la aprobación." };
  refrescar(servicioId);
  return { ok: true, mensaje: aprobar ? "Logística aprobada." : "Logística rechazada." };
}

export async function decidirDirector(servicioId: number, aprobar: boolean): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeAprobarDirector(c.usuario.rol)) return SIN_PERMISO;
  if (c.servicio.aprobacion_director?.estado !== "Pendiente")
    return { ok: false, error: "La aprobación del director ya no está pendiente." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios")
    .update({
      aprobacion_director: { estado: aprobar ? "Aprobado" : "Rechazado", fecha: fechaAprobacion(), usuario: c.usuario.nombre },
    })
    .eq("id", servicioId);
  if (error) return { ok: false, error: "No se pudo realizar la aprobación." };
  refrescar(servicioId);
  return { ok: true, mensaje: aprobar ? "Servicio aprobado." : "Servicio rechazado." };
}

export async function asignarAsesorMac(servicioId: number, macId: number | null): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeAsignarMac(c.usuario.rol)) return SIN_PERMISO;
  const supabase = await createClient();
  if (macId !== null) {
    const { data } = await supabase.from("Usuarios").select("rol").eq("id", macId).maybeSingle();
    if (data?.rol !== "mac") return { ok: false, error: "Elige un asesor mac válido." };
  }
  const { error } = await supabase.from("Servicios").update({ asesor_mac_id: macId }).eq("id", servicioId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(servicioId);
  return { ok: true, mensaje: "Asesor mac asignado." };
}

export async function borrarServicio(servicioId: number): Promise<Resultado> {
  const c = await contexto(servicioId);
  if (esResultado(c)) return c;
  if (!puedeBorrarServicio(c.usuario.rol)) return SIN_PERMISO;
  const supabase = await createClient();
  const { error } = await supabase.from("Servicios").delete().eq("id", servicioId);
  if (error) return { ok: false, error: "No se pudo eliminar el servicio. Puede tener registros asociados." };
  revalidatePath("/", "layout");
  return { ok: true, mensaje: "Servicio eliminado correctamente." };
}

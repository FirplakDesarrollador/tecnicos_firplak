/**
 * Lecturas de la agenda en el servidor, con la sesión del usuario (anon key +
 * su JWT). Las políticas RLS de estas tablas dejan leer todo a cualquier
 * usuario autenticado, así que el filtro por técnico se hace siempre aquí,
 * nunca en el navegador. Ver docs/analisis-modulos-tecnico.md, sección 7.
 */
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { alcanceHistorial, puedeVerModulo, ROLES_TECNICOS } from "@/lib/permisos";
import { exigirModulo, obtenerSesion, type Usuario } from "@/lib/datos/sesion";
import { COLUMNAS_VISITA, type Visita } from "@/lib/visitas";
import { conDetalleServicio, conDetalleServicioUna } from "@/lib/datos/trabajo-servicio";

export type Tecnico = Usuario;

export type SesionTecnico =
  | { estado: "sin_sesion" }
  | { estado: "error"; mensaje: string }
  | { estado: "sin_perfil"; correo: string | null }
  | { estado: "sin_permiso"; tecnico: Tecnico }
  | { estado: "ok"; tecnico: Tecnico };

/** Para páginas: redirige sin sesión o sin permiso (ver `exigirModulo`). */
export async function exigirSesionTecnico(moduloId: string = "mi-agenda"): Promise<SesionTecnico> {
  const sesion = await exigirModulo(moduloId);
  return sesion.estado === "ok" ? { estado: "ok", tecnico: sesion.usuario } : sesion;
}

export type OpcionTecnico = { id: number; nombre: string };

/** Técnicos cuyo historial puede ver el usuario, por nombre. */
export async function tecnicosVisibles(usuario: Usuario): Promise<Resultado<OpcionTecnico[]>> {
  const alcance = alcanceHistorial(usuario.rol);
  if (alcance === "propio") return { datos: [{ id: usuario.id, nombre: usuario.nombre }], error: null };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Usuarios")
    .select("id, display_name, correo")
    .in("rol", alcance === "externos" ? ["tecnico_externo"] : [...ROLES_TECNICOS])
    .order("display_name", { ascending: true });
  if (error) return { datos: null, error: error.message };
  return {
    datos: (data ?? []).map((u) => ({ id: Number(u.id), nombre: u.display_name?.trim() || u.correo })),
    error: null,
  };
}

/**
 * El usuario de la sesión si su rol ve el módulo (Mi agenda por defecto).
 * Las páginas redirigen al inicio con `sin_permiso`; ver `exigirModulo`.
 */
export const obtenerSesionTecnico = cache(
  async (moduloId: string = "mi-agenda"): Promise<SesionTecnico> => {
    const sesion = await obtenerSesion();
    if (sesion.estado === "sin_sesion" || sesion.estado === "error" || sesion.estado === "sin_perfil")
      return sesion;
    const tecnico = sesion.usuario;
    return sesion.estado === "ok" && puedeVerModulo(tecnico.rol, moduloId)
      ? { estado: "ok", tecnico }
      : { estado: "sin_permiso", tecnico };
  },
);

type Resultado<T> = { datos: T; error: null } | { datos: null; error: string };

/** Mi agenda: visitas abiertas del técnico (mismo filtro que FlutterFlow). */
export async function listarAgenda(tecnicoId: number): Promise<Resultado<Visita[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_visita_servicio")
    .select(COLUMNAS_VISITA)
    .eq("tecnico_id", tecnicoId)
    .eq("estado", true)
    .neq("nombre", "Preagendado")
    .returns<Visita[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: await conDetalleServicio(data ?? []), error: null };
}

/** Historial: servicios (no eventos personales) del técnico. */
export async function listarHistorial(
  tecnicoId: number,
  abiertas: boolean,
): Promise<Resultado<Visita[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_visita_servicio")
    .select(COLUMNAS_VISITA)
    .eq("tecnico_id", tecnicoId)
    .eq("personal", false)
    .eq("estado", abiertas)
    .eq("reagendado", false)
    .neq("nombre", "Preagendado")
    .not("fecha_hora_inicio", "is", null)
    .order("created_at", { ascending: true })
    .returns<Visita[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: await conDetalleServicio(data ?? []), error: null };
}

/** Una visita, solo si es del técnico (o de uno de los técnicos dados). */
export async function obtenerVisita(
  visitaId: number,
  tecnicoId: number | number[],
): Promise<Resultado<Visita | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_visita_servicio")
    .select(COLUMNAS_VISITA)
    .eq("id", visitaId)
    .in("tecnico_id", ([] as number[]).concat(tecnicoId))
    .limit(1)
    .returns<Visita[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: await conDetalleServicioUna(data?.[0] ?? null), error: null };
}

/** Firma de quien recibió (PNG en base64), solo de una visita del técnico. */
export async function obtenerFirma(
  visitaId: number,
  tecnicoId: number | number[],
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("query_visita_servicio")
    .select("firma_base64")
    .eq("id", visitaId)
    .in("tecnico_id", ([] as number[]).concat(tecnicoId))
    .limit(1)
    .returns<{ firma_base64: string | null }[]>();
  return data?.[0]?.firma_base64 ?? null;
}

/** Visitas abiertas en la tabla (incluye preagendadas), para detectar cruces. */
export async function listarVisitasAbiertas(
  tecnicoId: number,
): Promise<Resultado<Visita[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .select(
      "id, tecnico_id, servicio_id, estado, recurrente, dia_recurrente, nombre, reagendado, personal, fecha_hora_inicio, fecha_hora_fin, fecha_hora_inicio_real, fecha_hora_fin_real, ocurriendo, entrega_parcial, created_at",
    )
    .eq("tecnico_id", tecnicoId)
    .eq("estado", true)
    .order("fecha_hora_inicio", { ascending: true });
  if (error) return { datos: null, error: error.message };
  return {
    datos: (data ?? []).map((v) => ({ ...VISITA_SIN_SERVICIO, ...v }) as Visita),
    error: null,
  };
}

const VISITA_SIN_SERVICIO = {
  consecutivo: null,
  tipo_de_servicio: null,
  ubicacion_ciudad: null,
  ubicacion_direccion: null,
  ubicacion_contacto: null,
  ubicacion_telefono: null,
  ubicacion_nombre: null,
  consumidor_ciudad: null,
  consumidor_direccion: null,
  consumidor_descripcion_direccion: null,
  consumidor_contacto: null,
  consumidor_telefono: null,
  diagnostico_servicio: null,
  documentos_diagnostico: null,
  trabajo_realizado_servicio: null,
  documentos_trabajo_realizado: null,
  nombre_persona_recibe: null,
  telefono_persona_recibe: null,
  cedula_persona_recibe: null,
  correo_persona_recibe: null,
} satisfies Partial<Visita>;

export type Defecto = { id: number; defecto: string | null; planta: string | null };

/** Catálogo de defectos de calidad (tabla `Defectos`). */
export async function listarDefectos(): Promise<Resultado<Defecto[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Defectos")
    .select("id, defecto, planta")
    .order("defecto", { ascending: true });
  if (error) return { datos: null, error: error.message };
  return { datos: (data ?? []) as Defecto[], error: null };
}

/** Defectos ya registrados en la visita (`Servicios_Defectos`). */
export async function listarDefectosVisita(
  servicioId: number,
  visitaId: number,
): Promise<Resultado<number[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Servicios_Defectos")
    .select("defecto_id")
    .eq("servicio_id", servicioId)
    .eq("visita_id", visitaId);
  if (error) return { datos: null, error: error.message };
  return { datos: (data ?? []).map((d) => Number(d.defecto_id)), error: null };
}

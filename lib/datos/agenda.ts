/**
 * Lecturas de la agenda en el servidor, con la sesión del usuario (anon key +
 * su JWT). Las políticas RLS de estas tablas dejan leer todo a cualquier
 * usuario autenticado, así que el filtro por técnico se hace siempre aquí,
 * nunca en el navegador. Ver docs/analisis-modulos-tecnico.md, sección 7.
 */
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { puedeUsarAgenda } from "@/lib/tecnico/roles";
import { COLUMNAS_VISITA, type Visita } from "@/lib/visitas";

export type Tecnico = {
  id: number;
  nombre: string;
  rol: string | null;
  correo: string;
};

export type SesionTecnico =
  | { estado: "sin_sesion" }
  | { estado: "error"; mensaje: string }
  | { estado: "sin_perfil"; correo: string | null }
  | { estado: "sin_permiso"; tecnico: Tecnico }
  | { estado: "ok"; tecnico: Tecnico };

/** El técnico de la sesión: `Usuarios.user_id = auth.uid()` (como FlutterFlow). */
export const obtenerSesionTecnico = cache(async (): Promise<SesionTecnico> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { estado: "sin_sesion" };

  const { data, error } = await supabase
    .from("Usuarios")
    .select("id, display_name, nombres, apellidos, rol, correo")
    .eq("user_id", uid)
    .limit(1)
    .maybeSingle();

  if (error) return { estado: "error", mensaje: error.message };
  const correo = typeof claims.claims.email === "string" ? claims.claims.email : null;
  if (!data) return { estado: "sin_perfil", correo };

  const tecnico: Tecnico = {
    id: Number(data.id),
    nombre:
      data.display_name?.trim() ||
      [data.nombres, data.apellidos].filter(Boolean).join(" ").trim() ||
      data.correo,
    rol: data.rol ?? null,
    correo: data.correo,
  };
  return puedeUsarAgenda(tecnico.rol)
    ? { estado: "ok", tecnico }
    : { estado: "sin_permiso", tecnico };
});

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
  return { datos: data ?? [], error: null };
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
  return { datos: data ?? [], error: null };
}

/** Una visita, solo si es del técnico. */
export async function obtenerVisita(
  visitaId: number,
  tecnicoId: number,
): Promise<Resultado<Visita | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_visita_servicio")
    .select(COLUMNAS_VISITA)
    .eq("id", visitaId)
    .eq("tecnico_id", tecnicoId)
    .limit(1)
    .returns<Visita[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data?.[0] ?? null, error: null };
}

/** Firma de quien recibió (PNG en base64), solo de una visita del técnico. */
export async function obtenerFirma(
  visitaId: number,
  tecnicoId: number,
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("query_visita_servicio")
    .select("firma_base64")
    .eq("id", visitaId)
    .eq("tecnico_id", tecnicoId)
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

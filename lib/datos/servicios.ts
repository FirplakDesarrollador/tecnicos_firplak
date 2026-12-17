/**
 * Lecturas de servicios en el servidor, con la sesión del usuario. Las
 * políticas RLS dejan leer todo, así que el alcance por rol se aplica aquí.
 */
import { createClient } from "@/lib/supabase/server";
import type { Usuario } from "@/lib/datos/sesion";
import { ROLES_TECNICOS, puedeVerModulo } from "@/lib/permisos";
import {
  COLUMNAS_SERVICIO,
  MAC_EXCLUIDOS_FILTRO,
  alcanceServicios,
  camposBusquedaCerrado,
  cerradoEnAlcance,
  servicioEnAlcance,
  soloAbiertosEnAprobaciones,
  TIPOS_APROBACION,
  type EstadoPestana,
  type Servicio,
  type TipoAprobacion,
} from "@/lib/servicios";

type Resultado<T> = { datos: T; error: null } | { datos: null; error: string };

export type UsuarioConEquipo = Usuario & { colaboradores: number[] };

/** Agrega los colaboradores (`Usuarios.id_colaboradores`) que FlutterFlow usa para los comerciales. */
export async function conEquipo(usuario: Usuario): Promise<UsuarioConEquipo> {
  const supabase = await createClient();
  const { data } = await supabase.from("Usuarios").select("id_colaboradores").eq("id", usuario.id).maybeSingle();
  const lista = Array.isArray(data?.id_colaboradores) ? data.id_colaboradores.map(Number) : [];
  return { ...usuario, colaboradores: lista.filter(Number.isSafeInteger) };
}

/** Servicios abiertos del alcance del rol, del más antiguo al más nuevo (como FlutterFlow). */
export async function listarServicios(
  usuario: UsuarioConEquipo,
  abiertos: boolean,
): Promise<Resultado<Servicio[]>> {
  const supabase = await createClient();
  let consulta = supabase.from("query_servicios").select(COLUMNAS_SERVICIO).eq("estado", abiertos);
  const alcance = alcanceServicios(usuario.rol);
  if (alcance === "coordinador") consulta = consulta.eq("coordinador_id", usuario.id);
  if (alcance === "director") consulta = consulta.or(`comercial_id.eq.${usuario.id},coordinador_id.eq.${usuario.id}`);
  if (alcance === "comercial") consulta = consulta.in("comercial_id", [usuario.id, ...usuario.colaboradores]);
  const { data, error } = await consulta.order("created_at", { ascending: true }).limit(5000).returns<Servicio[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data ?? [], error: null };
}

/** Un servicio, solo si está en el alcance del usuario. */
export async function obtenerServicio(
  id: number,
  usuario: UsuarioConEquipo,
): Promise<Resultado<Servicio | null>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_servicios")
    .select(COLUMNAS_SERVICIO)
    .eq("id", id)
    .limit(1)
    .returns<Servicio[]>();
  if (error) return { datos: null, error: error.message };
  const s = data?.[0] ?? null;
  // Aprobaciones lista todos los servicios (como FlutterFlow), así que esos roles abren cualquiera.
  const visible =
    s &&
    (servicioEnAlcance(s, usuario) ||
      (s.estado === false && cerradoEnAlcance(s, usuario)) ||
      puedeVerModulo(usuario.rol, "aprobaciones"));
  return { datos: visible ? s : null, error: null };
}

/**
 * Servicios cerrados que coinciden con la búsqueda. Hace en el servidor lo que
 * la función `buscar_servicio`, pero con el usuario de la sesión (la función
 * recibe el id del usuario desde el navegador).
 */
export async function buscarCerrados(usuario: Usuario, busqueda: string): Promise<Resultado<Servicio[]>> {
  const supabase = await createClient();
  const valor = busqueda.trim().replace(/["\\]/g, "");
  const filtro = camposBusquedaCerrado(usuario.rol)
    .map((c) => `${c}.ilike."*${valor}*"`)
    .join(",");
  let consulta = supabase.from("query_servicios").select(COLUMNAS_SERVICIO).eq("estado", false).or(filtro);
  if (!cerradoEnAlcance({ comercial_id: -1, coordinador_id: -1 }, usuario))
    consulta = consulta.or(`coordinador_id.eq.${usuario.id},comercial_id.eq.${usuario.id}`);
  const { data, error } = await consulta.order("created_at", { ascending: true }).limit(500).returns<Servicio[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data ?? [], error: null };
}

/** Servicios con la aprobación del tipo en el estado de la pestaña. */
export async function listarAprobaciones(
  usuario: Usuario,
  tipo: TipoAprobacion,
  estado: EstadoPestana,
): Promise<Resultado<Servicio[]>> {
  const columna = TIPOS_APROBACION.find((t) => t.id === tipo)!.columna;
  const supabase = await createClient();
  let consulta = supabase.from("query_servicios").select(COLUMNAS_SERVICIO).eq(`${columna}->>estado`, estado);
  if (soloAbiertosEnAprobaciones(usuario.rol)) consulta = consulta.eq("estado", true);
  const { data, error } = await consulta.order("created_at", { ascending: true }).limit(2000).returns<Servicio[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data ?? [], error: null };
}

export type Comentario = {
  id: number;
  created_at: string | null;
  contenido: string | null;
  documentos: string[] | null;
  usuario_id: number | null;
  visita_id: number | null;
  tipo: string | null;
  display_name: string | null;
  correo: string | null;
};

export async function listarComentarios(servicioId: number): Promise<Resultado<Comentario[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_comentarios")
    .select("id, created_at, contenido, documentos, usuario_id, visita_id, tipo, display_name, correo")
    .eq("servicio_id", servicioId)
    .order("created_at", { ascending: true })
    .returns<Comentario[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data ?? [], error: null };
}

export type VisitaServicio = {
  id: number;
  tecnico_id: number | null;
  tecnico: string | null;
  estado: boolean | null;
  nombre: string | null;
  reagendado: boolean | null;
  ocurriendo: boolean | null;
  entrega_parcial: boolean | null;
  fecha_hora_inicio: string | null;
  fecha_hora_fin: string | null;
  fecha_hora_inicio_real: string | null;
  fecha_hora_fin_real: string | null;
};

export async function listarVisitasServicio(servicioId: number): Promise<Resultado<VisitaServicio[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .select(
      "id, tecnico_id, estado, nombre, reagendado, ocurriendo, entrega_parcial, fecha_hora_inicio, fecha_hora_fin, fecha_hora_inicio_real, fecha_hora_fin_real, created_at",
    )
    .eq("servicio_id", servicioId)
    .order("created_at", { ascending: false });
  if (error) return { datos: null, error: error.message };
  const ids = [...new Set((data ?? []).map((v) => v.tecnico_id).filter((x) => x !== null))];
  const nombres = new Map<number, string>();
  if (ids.length > 0) {
    const { data: us } = await supabase.from("Usuarios").select("id, display_name, correo").in("id", ids);
    for (const u of us ?? []) nombres.set(Number(u.id), u.display_name?.trim() || u.correo);
  }
  return {
    datos: (data ?? []).map((v) => ({
      ...v,
      id: Number(v.id),
      tecnico_id: v.tecnico_id === null ? null : Number(v.tecnico_id),
      tecnico: v.tecnico_id === null ? null : (nombres.get(Number(v.tecnico_id)) ?? null),
    })),
    error: null,
  };
}

export type LineaServicio = { id: number; nombre: string | null; sku: string | null; cantidad: number | null; detalle: string };

export async function listarProductosYRepuestos(
  servicioId: number,
): Promise<Resultado<{ productos: LineaServicio[]; repuestos: LineaServicio[] }>> {
  const supabase = await createClient();
  const [p, r] = await Promise.all([
    supabase
      .from("query_productos_servicio")
      .select("id, nombre, sku, cantidad, color_base, color_mueble, grupo")
      .eq("servicio_id", servicioId),
    supabase.from("query_repuestos_servicio").select("id, nombre, sku, cantidad").eq("servicio_id", servicioId),
  ]);
  if (p.error || r.error) return { datos: null, error: (p.error ?? r.error)!.message };
  return {
    datos: {
      productos: (p.data ?? []).map((x) => ({
        id: Number(x.id),
        nombre: x.nombre,
        sku: x.sku,
        cantidad: x.cantidad,
        detalle: [x.grupo, x.color_base, x.color_mueble].filter(Boolean).join(" · "),
      })),
      repuestos: (r.data ?? []).map((x) => ({ id: Number(x.id), nombre: x.nombre, sku: x.sku, cantidad: x.cantidad, detalle: "" })),
    },
    error: null,
  };
}

/** Servicio padre e hijos (`service_parent_id`). */
export async function listarRelacionados(s: Servicio): Promise<{ id: number; consecutivo: string; tipo: string | null; estado: boolean | null }[]> {
  const supabase = await createClient();
  const filtro = s.service_parent_id
    ? `service_parent_id.eq.${s.id},id.eq.${s.service_parent_id}`
    : `service_parent_id.eq.${s.id}`;
  const { data } = await supabase.from("Servicios").select("id, consecutivo, tipo_de_servicio, estado").or(filtro);
  return (data ?? []).map((x) => ({ id: Number(x.id), consecutivo: x.consecutivo, tipo: x.tipo_de_servicio, estado: x.estado }));
}

export type Opcion = { id: number; nombre: string };

/** Técnicos para agendar (mismos roles que FlutterFlow), por nombre. */
export async function listarTecnicosAgendables(): Promise<Opcion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("Usuarios")
    .select("id, display_name, correo")
    .in("rol", [...ROLES_TECNICOS])
    .order("display_name", { ascending: true });
  return (data ?? []).map((u) => ({ id: Number(u.id), nombre: u.display_name?.trim() || u.correo }));
}

/** Asesores mac con usuario activo, sin los excluidos por FlutterFlow. */
export async function listarAsesoresMac(): Promise<Opcion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("Usuarios")
    .select("id, display_name, correo")
    .eq("rol", "mac")
    .not("user_id", "is", null)
    .order("display_name", { ascending: true });
  return (data ?? [])
    .filter((u) => !MAC_EXCLUIDOS_FILTRO.includes(Number(u.id)))
    .map((u) => ({ id: Number(u.id), nombre: u.display_name?.trim() || u.correo }));
}

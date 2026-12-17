/** Lecturas de Exhibiciones en el servidor, con el alcance del rol. */
import { createClient } from "@/lib/supabase/server";
import { conEquipo } from "@/lib/datos/servicios";
import { paginar } from "@/lib/datos/paginar";
import type { Usuario } from "@/lib/datos/sesion";
import {
  COLUMNAS_SALA,
  ROLES_ASESOR_SALA,
  TIPOS_CLIENTE_EXHIBICION,
  salaEnAlcance,
  soloSalasPropias,
  type Sala,
} from "@/lib/exhibiciones";

type Resultado<T> = { datos: T; error: null } | { datos: null; error: string };

export async function listarSalas(usuario: Usuario, activo: boolean): Promise<Resultado<Sala[]>> {
  const supabase = await createClient();
  let consulta = supabase
    .from("query_ubicaciones")
    .select(COLUMNAS_SALA)
    .eq("activo", activo)
    .in("cliente_tipo", TIPOS_CLIENTE_EXHIBICION);
  if (soloSalasPropias(usuario.rol)) {
    const equipo = await conEquipo(usuario);
    consulta = consulta.in("asesor_id", [usuario.id, ...equipo.colaboradores]);
  }
  return paginar((desde, hasta) =>
    consulta.order("nombre", { ascending: true }).order("id", { ascending: true }).range(desde, hasta).returns<Sala[]>(),
  );
}

/**
 * La sala, solo si está en el alcance del usuario. Desde Base de datos
 * (`cualquiera`) se abre cualquier sala, como en FlutterFlow.
 */
export async function obtenerSala(
  id: number,
  usuario: Usuario,
  cualquiera = false,
): Promise<Resultado<Sala | null>> {
  if (!Number.isSafeInteger(id) || id <= 0) return { datos: null, error: null };
  const supabase = await createClient();
  const { data, error } = await supabase.from("query_ubicaciones").select(COLUMNAS_SALA).eq("id", id).limit(1).returns<Sala[]>();
  if (error) return { datos: null, error: error.message };
  const sala = data?.[0] ?? null;
  if (!sala) return { datos: null, error: null };
  if (cualquiera) return { datos: sala, error: null };
  return { datos: salaEnAlcance(sala, await conEquipo(usuario)) ? sala : null, error: null };
}

export type ProductoSala = {
  id: number;
  producto_id: number | null;
  producto_sku: string | null;
  producto_descripcion: string | null;
  producto_grupo: string | null;
  mueble_marcado: boolean | null;
  creado_por_nombre: string | null;
};

export async function listarProductosSala(salaId: number): Promise<Resultado<ProductoSala[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_exhibiciones")
    .select("id, producto_id, producto_sku, producto_descripcion, producto_grupo, mueble_marcado, creado_por_nombre")
    .eq("ubicacion_id", salaId)
    .order("producto_descripcion", { ascending: true })
    .returns<ProductoSala[]>();
  if (error) return { datos: null, error: error.message };
  return { datos: data ?? [], error: null };
}

export type Opcion = { id: number; nombre: string };

export async function listarAsesoresSala(): Promise<Opcion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("Usuarios")
    .select("id, display_name, correo")
    .in("rol", ROLES_ASESOR_SALA)
    .order("display_name", { ascending: true });
  return (data ?? []).map((u) => ({ id: Number(u.id), nombre: u.display_name?.trim() || u.correo }));
}

export async function listarCiudadesSala(): Promise<Opcion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("query_ciudades")
    .select("id, ciudad, departamento")
    .order("ciudad", { ascending: true })
    .limit(3000);
  return (data ?? []).map((c) => ({ id: Number(c.id), nombre: [c.ciudad, c.departamento].filter(Boolean).join(", ") }));
}

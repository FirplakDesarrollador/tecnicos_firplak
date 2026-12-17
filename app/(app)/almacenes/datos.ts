/** Lecturas de Inventario almacenes, con el alcance del rol. */
import { createClient } from "@/lib/supabase/server";
import { paginar } from "@/lib/datos/paginar";
import { conEquipo } from "@/lib/datos/servicios";
import type { Usuario } from "@/lib/datos/sesion";
import { almacenEnAlcance, soloAlmacenesPropios, type ItemInventario } from "@/lib/almacenes";
import { COLUMNAS_SALA, type Sala } from "@/lib/exhibiciones";

export async function listarAlmacenes(usuario: Usuario, activo: boolean) {
  const supabase = await createClient();
  let consulta = supabase.from("query_ubicaciones").select(COLUMNAS_SALA).eq("activo", activo).eq("cliente_tipo", "Distribuidor");
  if (soloAlmacenesPropios(usuario.rol)) {
    const equipo = await conEquipo(usuario);
    consulta = consulta.in("asesor_id", [usuario.id, ...equipo.colaboradores]);
  }
  return paginar((d, h) => consulta.order("nombre", { ascending: true }).order("id").range(d, h).returns<Sala[]>());
}

export async function obtenerAlmacen(id: number, usuario: Usuario): Promise<Sala | null | "error"> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("query_ubicaciones").select(COLUMNAS_SALA).eq("id", id).limit(1).returns<Sala[]>();
  if (error) return "error";
  const sala = data?.[0];
  if (!sala) return null;
  return almacenEnAlcance(sala, await conEquipo(usuario)) ? sala : null;
}

export async function listarInventario(salaId: number) {
  const supabase = await createClient();
  return paginar((d, h) =>
    supabase
      .from("query_inventario_almacenes")
      .select("id, producto_id, cantidad, descripcion, sku, grupo, color_base, color_mueble, medidas")
      .eq("ubicacion_id", salaId)
      .order("descripcion", { ascending: true })
      .order("id")
      .range(d, h)
      .returns<ItemInventario[]>(),
  );
}

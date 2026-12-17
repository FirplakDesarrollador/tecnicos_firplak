"use server";

/** Acciones de Inventario almacenes, como inventory_product_card y agregar_producto_inventario. */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { usuarioDelModulo, type Usuario } from "@/lib/datos/sesion";
import { aTextoBase, ahoraBogota } from "@/lib/fechas";
import { validarCantidad } from "@/lib/almacenes";
import { GRUPOS_PRODUCTO } from "@/lib/solicitud";
import { iniciaPor } from "@/lib/visitas";
import { obtenerAlmacen } from "./datos";

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string };
const ERROR_CONEXION = "No pudimos guardar. Revisa tu conexión e intenta de nuevo.";
const SIN_PERMISO: Resultado = { ok: false, error: "Tu rol no puede modificar este inventario." };

async function contexto(salaId: number): Promise<Usuario | Resultado> {
  const usuario = await usuarioDelModulo("almacenes");
  if (!usuario) return SIN_PERMISO;
  const sala = await obtenerAlmacen(salaId, usuario);
  if (sala === "error") return { ok: false, error: ERROR_CONEXION };
  if (!sala) return { ok: false, error: "No encontramos el almacén o no está a tu cargo." };
  return usuario;
}
const esResultado = (x: unknown): x is Resultado => typeof x === "object" && x !== null && "ok" in x;

async function itemDelAlmacen(salaId: number, itemId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("inventario_almacenes")
    .select("id, cantidad")
    .eq("id", itemId)
    .eq("ubicacion_id", salaId)
    .maybeSingle();
  return data;
}

/** Ajusta la cantidad y registra el movimiento con la observación. */
export async function ajustarCantidad(salaId: number, itemId: number, nueva: number, observacion: string): Promise<Resultado> {
  const u = await contexto(salaId);
  if (esResultado(u)) return u;
  const item = await itemDelAlmacen(salaId, itemId);
  if (!item) return { ok: false, error: "El producto ya no está en el inventario." };
  const error = validarCantidad(nueva, item.cantidad);
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const ahora = aTextoBase(ahoraBogota());
  const r1 = await supabase.from("inventario_almacenes").update({ cantidad: nueva }).eq("id", itemId);
  if (r1.error) return { ok: false, error: ERROR_CONEXION };
  const r2 = await supabase.from("movimientos_inventario").insert({
    created_at: ahora,
    inventario_id: itemId,
    observacion: observacion.trim().slice(0, 500),
    created_by: u.id,
    cantidad_anterior: item.cantidad,
    cantidad_nueva: nueva,
    movimiento: nueva - (item.cantidad ?? 0),
  });
  revalidatePath(`/almacenes/${salaId}`);
  if (r2.error) return { ok: false, error: "La cantidad cambió, pero no se pudo registrar el movimiento." };
  return { ok: true, mensaje: "Cantidad actualizada." };
}

export async function quitarDelInventario(salaId: number, itemId: number): Promise<Resultado> {
  const u = await contexto(salaId);
  if (esResultado(u)) return u;
  if (!(await itemDelAlmacen(salaId, itemId))) return { ok: false, error: "El producto ya no está en el inventario." };
  const supabase = await createClient();
  const { error } = await supabase.from("inventario_almacenes").delete().eq("id", itemId);
  if (error) return { ok: false, error: "No se pudo eliminar. Puede tener movimientos asociados." };
  revalidatePath(`/almacenes/${salaId}`);
  return { ok: true, mensaje: "Producto eliminado del inventario." };
}

export type ProductoOpcion = { id: number; nombre: string; sku: string; grupo: string };

export async function buscarProductosAlmacen(salaId: number, q: string): Promise<ProductoOpcion[] | { error: string }> {
  const u = await contexto(salaId);
  if (esResultado(u)) return { error: u.ok ? "" : u.error };
  const texto = q.trim().slice(0, 60);
  if (texto.length < 2) return [];
  const patron = texto.replace(/[,()*"\\%]/g, " ").trim();
  const grupo = GRUPOS_PRODUCTO.find((g) => g.toLowerCase() === patron.toLowerCase());
  const supabase = await createClient();
  const [catalogo, actuales] = await Promise.all([
    supabase
      .from("Productos")
      .select("id, nombre, sku, grupo")
      .or([`nombre.ilike.*${patron}*`, `sku.ilike.*${patron}*`, ...(grupo ? [`grupo.eq.${grupo}`] : [])].join(","))
      .order("nombre", { ascending: true })
      .limit(200),
    supabase.from("inventario_almacenes").select("producto_id").eq("ubicacion_id", salaId),
  ]);
  if (catalogo.error) return { error: ERROR_CONEXION };
  const ya = new Set((actuales.data ?? []).map((x) => Number(x.producto_id)));
  return (catalogo.data ?? [])
    .filter((p) => !ya.has(Number(p.id)))
    .filter((p) => iniciaPor(texto, p.nombre ?? "") || iniciaPor(texto, p.sku ?? "") || iniciaPor(texto, p.grupo ?? ""))
    .slice(0, 40)
    .map((p) => ({ id: Number(p.id), nombre: p.nombre ?? "", sku: p.sku ?? "", grupo: p.grupo ?? "" }));
}

/** Añade el producto con cantidad 0. */
export async function agregarAlInventario(salaId: number, productoId: number): Promise<Resultado> {
  const u = await contexto(salaId);
  if (esResultado(u)) return u;
  const supabase = await createClient();
  const { data: existe } = await supabase
    .from("inventario_almacenes")
    .select("id")
    .eq("ubicacion_id", salaId)
    .eq("producto_id", productoId)
    .limit(1);
  if (existe && existe.length > 0) return { ok: false, error: "El producto ya está en el inventario." };
  const ahora = aTextoBase(ahoraBogota());
  const { error } = await supabase.from("inventario_almacenes").insert({
    created_at: ahora,
    modified_by: u.id,
    modified_at: ahora,
    producto_id: productoId,
    ubicacion_id: salaId,
    cantidad: 0,
  });
  if (error) return { ok: false, error: ERROR_CONEXION };
  revalidatePath(`/almacenes/${salaId}`);
  return { ok: true, mensaje: "Producto añadido con cantidad 0." };
}

export type Movimiento = {
  id: number;
  created_at: string | null;
  observacion: string | null;
  cantidad_anterior: number | null;
  cantidad_nueva: number | null;
  cantidad: number | null;
  modificado_por: string | null;
};

/** Últimos 20 movimientos del producto. */
export async function movimientosDe(salaId: number, itemId: number): Promise<Movimiento[] | { error: string }> {
  const u = await contexto(salaId);
  if (esResultado(u)) return { error: u.ok ? "" : u.error };
  if (!(await itemDelAlmacen(salaId, itemId))) return { error: "El producto ya no está en el inventario." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_movi_invent_almacenes")
    .select("id, created_at, observacion, cantidad_anterior, cantidad_nueva, cantidad, modificado_por")
    .eq("inventario_id", itemId)
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []) as Movimiento[];
}

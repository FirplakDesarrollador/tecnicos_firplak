"use server";

/**
 * Acciones del detalle de la sala. Mismas tablas y columnas que
 * pages/sala_details y components/agregar_producto_exhibicion.
 */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { obtenerSala } from "@/lib/datos/exhibiciones";
import { usuarioDelModulo, type Usuario } from "@/lib/datos/sesion";
import { aTextoBase, ahoraBogota } from "@/lib/fechas";
import {
  ROLES_ASESOR_SALA,
  puedeCambiarAsesorSala,
  urlExhibicionValida,
  validarSala,
  type DatosSala,
  type Sala,
} from "@/lib/exhibiciones";
import { GRUPOS_PRODUCTO } from "@/lib/solicitud";

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string; campos?: Record<string, string> };

const ERROR_CONEXION = "No pudimos guardar el cambio. Revisa tu conexión e intenta de nuevo.";
const SIN_PERMISO: Resultado = { ok: false, error: "Tu rol no puede hacer esta acción." };
const NO_ENCONTRADA: Resultado = { ok: false, error: "No encontramos la sala o no está a tu cargo." };

async function contexto(salaId: number): Promise<{ usuario: Usuario; sala: Sala } | Resultado> {
  // El detalle de la sala se abre desde Exhibiciones y desde Base de datos.
  const desdeBD = await usuarioDelModulo("base-datos");
  const usuario = desdeBD ?? (await usuarioDelModulo("exhibiciones"));
  if (!usuario) return SIN_PERMISO;
  const r = await obtenerSala(salaId, usuario, desdeBD !== null);
  if (r.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (!r.datos) return NO_ENCONTRADA;
  return { usuario, sala: r.datos };
}
const esResultado = (x: unknown): x is Resultado => typeof x === "object" && x !== null && "ok" in x;
const refrescar = (id: number) => {
  revalidatePath(`/exhibiciones/${id}`);
  revalidatePath(`/base-datos/salas/${id}`);
};

export async function guardarSala(salaId: number, d: DatosSala): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  const campos = validarSala(d);
  if (Object.keys(campos).length > 0) return { ok: false, error: "Revisa los campos marcados.", campos };
  const supabase = await createClient();
  let asesorId = c.sala.asesor_id;
  if (d.asesorId !== c.sala.asesor_id && puedeCambiarAsesorSala(c.usuario.rol)) {
    if (d.asesorId !== null) {
      const { data } = await supabase.from("Usuarios").select("rol").eq("id", d.asesorId).maybeSingle();
      if (!data || !ROLES_ASESOR_SALA.includes(data.rol)) return { ok: false, error: "Elige un asesor válido." };
    }
    asesorId = d.asesorId;
  }
  const { error } = await supabase
    .from("Ubicaciones")
    .update({
      nombre_contacto: d.contacto.trim(),
      telefono: d.telefono.trim(),
      nombre: d.nombre.trim(),
      direccion: d.direccion.trim(),
      nit: d.nit.trim(),
      ciudad_id: d.ciudadId,
      activo: d.activo,
      pop_banos: d.popBanos,
      pop_cocinas: d.popCocinas,
      pop_labores: d.popLabores,
      pop_hidros: d.popHidros,
      pop_no_aplica: d.popNoAplica,
      permite_exhibir: d.permiteExhibir,
      modified_by: c.usuario.id,
      modified_at: aTextoBase(ahoraBogota()),
      asesor_id: asesorId,
    })
    .eq("id", salaId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  revalidatePath("/exhibiciones");
  return { ok: true, mensaje: "Cliente actualizado correctamente." };
}

export type ProductoCatalogo = { id: number; nombre: string; sku: string; grupo: string };

/** Productos del catálogo que aún no están en la sala, por nombre, SKU o grupo. */
export async function buscarProductosSala(salaId: number, q: string): Promise<ProductoCatalogo[] | { error: string }> {
  const c = await contexto(salaId);
  if (esResultado(c)) return { error: c.ok ? "" : c.error };
  const texto = q.trim().slice(0, 60);
  if (texto.length < 2) return [];
  const supabase = await createClient();
  // FlutterFlow filtra en el navegador todo el catálogo; aquí se acota en la base por nombre, SKU o grupo.
  const patron = texto.replace(/[,()*"\\%]/g, " ").trim();
  const grupo = GRUPOS_PRODUCTO.find((g) => g.toLowerCase() === patron.toLowerCase());
  const filtro = [`nombre.ilike.*${patron}*`, `sku.ilike.*${patron}*`, ...(grupo ? [`grupo.eq.${grupo}`] : [])].join(",");
  const [catalogo, actuales] = await Promise.all([
    supabase.from("Productos").select("id, nombre, sku, grupo").or(filtro).order("nombre", { ascending: true }).limit(200),
    supabase.from("productos_ubicaciones").select("producto_id").eq("ubicacion_id", salaId),
  ]);
  if (catalogo.error) return { error: ERROR_CONEXION };
  const ya = new Set((actuales.data ?? []).map((x) => Number(x.producto_id)));
  return (catalogo.data ?? [])
    .filter((p) => !ya.has(Number(p.id)))
    .slice(0, 40)
    .map((p) => ({ id: Number(p.id), nombre: p.nombre ?? "", sku: p.sku ?? "", grupo: p.grupo ?? "" }));
}

export async function agregarProductoSala(salaId: number, productoId: number, muebleMarcado: boolean): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  const supabase = await createClient();
  const { data: producto } = await supabase.from("Productos").select("id, nombre").eq("id", productoId).maybeSingle();
  if (!producto) return { ok: false, error: "El producto no existe." };
  const { error } = await supabase.from("productos_ubicaciones").insert({
    created_at: aTextoBase(ahoraBogota()),
    producto_id: productoId,
    ubicacion_id: salaId,
    created_by: c.usuario.id,
    comentario: producto.nombre,
    mueble_marcado: muebleMarcado,
  });
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  return { ok: true, mensaje: "Producto agregado." };
}

async function productoDeLaSala(salaId: number, filaId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("productos_ubicaciones")
    .select("id, mueble_marcado")
    .eq("id", filaId)
    .eq("ubicacion_id", salaId)
    .maybeSingle();
  return data;
}

export async function cambiarMuebleMarcado(salaId: number, filaId: number): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  const fila = await productoDeLaSala(salaId, filaId);
  if (!fila) return { ok: false, error: "El producto ya no está en la sala." };
  const supabase = await createClient();
  const { error } = await supabase.from("productos_ubicaciones").update({ mueble_marcado: !fila.mueble_marcado }).eq("id", filaId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  return { ok: true, mensaje: "Producto actualizado correctamente." };
}

export async function quitarProductoSala(salaId: number, filaId: number): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  if (!(await productoDeLaSala(salaId, filaId))) return { ok: false, error: "El producto ya no está en la sala." };
  const supabase = await createClient();
  const { error } = await supabase.from("productos_ubicaciones").delete().eq("id", filaId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  return { ok: true, mensaje: "Producto eliminado." };
}

export async function agregarFotosSala(salaId: number, urls: string[]): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const validas = urls.filter((u) => urlExhibicionValida(u, base, salaId)).slice(0, 20);
  if (!validas.length) return { ok: false, error: "No hay archivos válidos para guardar." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("Ubicaciones")
    .update({ fotos: [...(c.sala.fotos ?? []), ...validas], modified_by: c.usuario.id, modified_at: aTextoBase(ahoraBogota()) })
    .eq("id", salaId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  return { ok: true, mensaje: validas.length === 1 ? "Foto cargada." : "Fotos cargadas." };
}

export async function quitarFotoSala(salaId: number, url: string): Promise<Resultado> {
  const c = await contexto(salaId);
  if (esResultado(c)) return c;
  const fotos = c.sala.fotos ?? [];
  const i = fotos.indexOf(url);
  if (i < 0) return { ok: false, error: "La foto ya no está en la sala." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("Ubicaciones")
    .update({ fotos: fotos.filter((_, j) => j !== i) })
    .eq("id", salaId);
  if (error) return { ok: false, error: ERROR_CONEXION };
  refrescar(salaId);
  return { ok: true, mensaje: "Foto eliminada." };
}

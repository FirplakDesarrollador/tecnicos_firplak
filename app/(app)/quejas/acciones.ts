"use server";

/** Acciones de Quejas: buscadores y radicar (formulariodequejas de FlutterFlow). */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { usuarioDelModulo } from "@/lib/datos/sesion";
import { validarQueja, type ProductoQueja } from "@/lib/quejas";

const SIN_PERMISO = "Tu rol no puede radicar quejas.";
const ERROR_CONEXION = "No pudimos completar la acción. Revisa tu conexión e intenta de nuevo.";
const limpiar = (q: string) => q.trim().slice(0, 60).replace(/[,()*"\\%]/g, " ").trim();

export type LugarQueja = { id: number; nombre: string | null; cliente: string | null; ciudad: string | null; direccion: string | null };
export type ClienteQueja = { id: number; contacto: string | null; cedula: string | null; ciudad: string | null };

export async function buscarLugaresQueja(q: string): Promise<LugarQueja[] | { error: string }> {
  if (!(await usuarioDelModulo("quejas"))) return { error: SIN_PERMISO };
  const t = limpiar(q);
  if (t.length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_ubicaciones")
    .select("id, nombre, cliente_nombre, ciudad, direccion")
    .or(`nombre.ilike.*${t}*,cliente_nombre.ilike.*${t}*,nit.ilike.*${t}*,direccion.ilike.*${t}*`)
    .order("nombre", { ascending: true })
    .limit(30);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map((u) => ({ id: Number(u.id), nombre: u.nombre, cliente: u.cliente_nombre, ciudad: u.ciudad, direccion: u.direccion }));
}

export async function buscarClientesQueja(q: string): Promise<ClienteQueja[] | { error: string }> {
  if (!(await usuarioDelModulo("quejas"))) return { error: SIN_PERMISO };
  const t = limpiar(q);
  if (t.length < 4) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_consumidores")
    .select("id, contacto, cedula, ciudad")
    .or(`contacto.ilike.${t}*,cedula.ilike.${t}*`)
    .order("contacto", { ascending: true })
    .limit(20);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map((c) => ({ id: Number(c.id), contacto: c.contacto, cedula: c.cedula, ciudad: c.ciudad }));
}

export async function buscarProductosQueja(q: string): Promise<ProductoQueja[] | { error: string }> {
  if (!(await usuarioDelModulo("quejas"))) return { error: SIN_PERMISO };
  const t = limpiar(q);
  if (t.length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Productos")
    .select("id, nombre, sku")
    .or(`nombre.ilike.*${t}*,sku.ilike.*${t}*`)
    .order("nombre", { ascending: true })
    .limit(30);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map((p) => ({ id: Number(p.id), sku: p.sku ?? "", nombre: p.nombre ?? "", cantidad: 1 }));
}

export type EnvioQueja = {
  canal: string;
  lugarId: number | null;
  clienteFinalId: number | null;
  numeroPedido: string;
  detalle: string;
  compra: { id: number; cantidad: number }[];
  novedad: { id: number; cantidad: number }[];
};

export async function radicarQueja(envio: EnvioQueja): Promise<{ ok: true; id: number } | { ok: false; errores: string[] }> {
  if (!(await usuarioDelModulo("quejas"))) return { ok: false, errores: [SIN_PERMISO] };
  const errores = validarQueja({ ...envio, compra: envio.compra.length, novedad: envio.novedad.length });
  if (errores.length > 0) return { ok: false, errores };
  const supabase = await createClient();
  // Lugar, cliente final y productos se releen de la base.
  const ids = [...new Set([...envio.compra, ...envio.novedad].map((p) => p.id))].slice(0, 100);
  const [lugar, cliente, productos] = await Promise.all([
    supabase.from("query_ubicaciones").select("nombre, telefono, nombre_contacto, ciudad, direccion").eq("id", envio.lugarId!).maybeSingle(),
    envio.clienteFinalId
      ? supabase.from("query_consumidores").select("contacto, ciudad, direccion, telefono").eq("id", envio.clienteFinalId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("Productos").select("id, nombre, sku").in("id", ids),
  ]);
  if (lugar.error || cliente.error || productos.error) return { ok: false, errores: [ERROR_CONEXION] };
  if (!lugar.data) return { ok: false, errores: ["El cliente distribuidor elegido ya no existe."] };
  const porId = new Map((productos.data ?? []).map((p) => [Number(p.id), p]));
  const aJson = (lista: { id: number; cantidad: number }[]) =>
    lista
      .filter((p) => porId.has(p.id))
      .map((p) => ({ sku: porId.get(p.id)!.sku ?? "", nombre: porId.get(p.id)!.nombre ?? "", id: p.id, cantidad: Math.max(1, Math.floor(p.cantidad) || 1) }));
  const l = lugar.data;
  const c = cliente.data;
  const { data, error } = await supabase
    .from("queja")
    .insert({
      canal_venta: envio.canal,
      cliente_distribuidor: l.nombre,
      telefono_almacen: l.telefono,
      contacto_almacen: l.nombre_contacto,
      es_cliente_final: c ? "Sí" : "No",
      nombre_cliente_final: c ? c.contacto : l.nombre,
      ciudad_cliente_final: c ? c.ciudad : l.ciudad,
      direccion_cliente_final: c ? c.direccion : l.direccion,
      telefono_cliente_final: c ? c.telefono : l.telefono,
      numero_pedido: envio.numeroPedido.trim().slice(0, 40),
      detalle: envio.detalle.trim().slice(0, 2000),
      productos: aJson(envio.compra),
      productonovedad: aJson(envio.novedad),
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, errores: [ERROR_CONEXION] };
  revalidatePath("/quejas");
  return { ok: true, id: Number(data.id) };
}

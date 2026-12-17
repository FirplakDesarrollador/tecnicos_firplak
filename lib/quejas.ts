/**
 * Quejas (quejas_list, formulariodequejas y formulariodequejas_view de
 * FlutterFlow, ocultos en el menú con `if (false)`). Lógica pura.
 */
export const CANALES_QUEJA = [
  "Canal Distribuidor",
  "Canal Exportador",
  "Canal Constructor",
  "Canal Propio Firplakhome",
  "Canal Propio E-commerce",
] as const;

export type ProductoQueja = { id: number | null; sku: string; nombre: string; cantidad: number };

export type Queja = {
  id: number;
  created_at: string | null;
  codigo_queja: string | null;
  canal_venta: string | null;
  numero_pedido: string | null;
  cliente_distribuidor: string | null;
  telefono_almacen: string | null;
  contacto_almacen: string | null;
  nombre_cliente_final: string | null;
  ciudad_cliente_final: string | null;
  direccion_cliente_final: string | null;
  telefono_cliente_final: string | null;
  estado: string | null;
  detalle: string | null;
  productos: unknown;
  productonovedad: unknown;
};

export const COLUMNAS_QUEJA =
  "id, created_at, codigo_queja, canal_venta, numero_pedido, cliente_distribuidor, telefono_almacen, contacto_almacen, nombre_cliente_final, ciudad_cliente_final, direccion_cliente_final, telefono_cliente_final, estado, detalle, productos, productonovedad";

/** `ingresarproductos`: [{ sku, nombre, id, cantidad }]. Tolera datos viejos o vacíos. */
export function productosDeQueja(valor: unknown): ProductoQueja[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((p): p is Record<string, unknown> => typeof p === "object" && p !== null)
    .map((p) => ({
      id: typeof p.id === "number" ? p.id : null,
      sku: String(p.sku ?? ""),
      nombre: String(p.nombre ?? ""),
      cantidad: Number(p.cantidad) > 0 ? Number(p.cantidad) : 1,
    }));
}

export type DatosQueja = {
  canal: string;
  lugarId: number | null;
  numeroPedido: string;
  detalle: string;
  compra: number;
  novedad: number;
};

export function validarQueja(d: DatosQueja): string[] {
  const e: string[] = [];
  if (!(CANALES_QUEJA as readonly string[]).includes(d.canal)) e.push("Elige el canal de venta.");
  if (!d.lugarId) e.push("Elige el cliente distribuidor o la sala.");
  if (d.detalle.trim().length < 10) e.push("Describe la queja con al menos 10 caracteres.");
  if (d.compra === 0) e.push("Agrega al menos un producto de la compra.");
  if (d.novedad === 0) e.push("Agrega al menos un producto con novedad.");
  return e;
}

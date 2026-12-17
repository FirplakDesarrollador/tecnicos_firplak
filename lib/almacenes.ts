/**
 * Reglas de "Inventario almacenes" (pages/almacenes, pages/inventario_almacen,
 * components/inventory_product_card y agregar_producto_inventario). Lógica pura.
 */
import { rolEn } from "./permisos";
import { iniciaPor } from "./visitas";

/** Estos roles solo ven los almacenes de sus salas y las de sus colaboradores. */
export const soloAlmacenesPropios = (rol: string | null) =>
  rolEn(["comercial", "promotor", "asesor_tecnico", "promotor_tecnico"], rol);

export const puedeFiltrarAsesorAlmacen = (rol: string | null) =>
  rolEn(["desarrollador", "mac", "coordinador_comercial", "director_comercial", "gerente"], rol);

export function almacenEnAlcance(
  s: { asesor_id: number | null; cliente_tipo: string | null },
  usuario: { id: number; rol: string | null; colaboradores: number[] },
): boolean {
  if (s.cliente_tipo !== "Distribuidor") return false;
  if (!soloAlmacenesPropios(usuario.rol)) return true;
  return s.asesor_id !== null && [usuario.id, ...usuario.colaboradores].includes(s.asesor_id);
}

export type ItemInventario = {
  id: number;
  producto_id: number | null;
  cantidad: number | null;
  descripcion: string | null;
  sku: string | null;
  grupo: string | null;
  color_base: string | null;
  color_mueble: string | null;
  medidas: string | null;
};

/** Búsqueda por SKU o descripción y filtro por grupo. */
export function filtrarInventario(lista: ItemInventario[], q: string, grupo: string): ItemInventario[] {
  const t = q.trim();
  return lista.filter(
    (i) => (!t || iniciaPor(t, i.sku ?? "") || iniciaPor(t, i.descripcion ?? "")) && (!grupo || i.grupo === grupo),
  );
}

/** Valida la nueva cantidad: entero, no negativo y distinto de la actual. */
export function validarCantidad(nueva: number, actual: number | null): string | null {
  if (!Number.isInteger(nueva) || nueva < 0) return "La cantidad debe ser un número entero, cero o mayor.";
  if (nueva > 1_000_000) return "La cantidad es demasiado grande.";
  if (nueva === (actual ?? 0)) return "La cantidad no cambió.";
  return null;
}

import { describe, expect, it } from "vitest";
import { almacenEnAlcance, filtrarInventario, validarCantidad } from "./almacenes";

describe("almacenes", () => {
  it("solo distribuidores, y propios para el promotor", () => {
    const promotor = { id: 2, rol: "promotor", colaboradores: [] };
    expect(almacenEnAlcance({ asesor_id: 2, cliente_tipo: "Distribuidor" }, promotor)).toBe(true);
    expect(almacenEnAlcance({ asesor_id: 2, cliente_tipo: "Propio" }, promotor)).toBe(false);
    expect(almacenEnAlcance({ asesor_id: 9, cliente_tipo: "Distribuidor" }, { id: 1, rol: "gerente", colaboradores: [] })).toBe(true);
  });
  it("filtra el inventario y valida la cantidad", () => {
    const l = [{ id: 1, producto_id: 1, cantidad: 3, descripcion: "Lavamanos", sku: "LV1", grupo: "BANO", color_base: null, color_mueble: null, medidas: null }];
    expect(filtrarInventario(l, "lava", "").length).toBe(1);
    expect(filtrarInventario(l, "", "COCINAS").length).toBe(0);
    expect(validarCantidad(3, 3)).toMatch(/no cambió/);
    expect(validarCantidad(-1, 3)).not.toBeNull();
    expect(validarCantidad(5, 3)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { productosDeQueja, validarQueja } from "./quejas";

describe("quejas", () => {
  it("lee los productos guardados", () => {
    expect(productosDeQueja([{ sku: "A1", nombre: "Lavamanos", id: 3, cantidad: 2 }])).toEqual([{ id: 3, sku: "A1", nombre: "Lavamanos", cantidad: 2 }]);
    expect(productosDeQueja(null)).toEqual([]);
  });
  it("valida la queja", () => {
    const ok = { canal: "Canal Distribuidor", lugarId: 1, numeroPedido: "", detalle: "El mueble llegó roto", compra: 1, novedad: 1 };
    expect(validarQueja(ok)).toEqual([]);
    expect(validarQueja({ ...ok, canal: "x", compra: 0 }).length).toBe(2);
  });
});

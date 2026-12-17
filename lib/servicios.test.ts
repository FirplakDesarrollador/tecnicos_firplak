import { describe, expect, it } from "vitest";
import {
  alcanceServicios,
  diaBogota,
  filtrarServicios,
  puedeAprobarLogistica,
  puedeBorrarServicio,
  puedeCerrar,
  puedeEditarPedido,
  servicioEnAlcance,
  type FiltrosServicios,
  type Servicio,
} from "./servicios";

const base = (x: Partial<Servicio>): Servicio =>
  ({ id: 1, consecutivo: "FAbcDefGara1", comercial_id: null, coordinador_id: null, created_at: null, ...x }) as Servicio;
const sinFiltros: FiltrosServicios = { q: "", fecha: "", tecnico: "", estado: "", asesorMac: null, sinAsignar: false };

describe("alcance de servicios por rol", () => {
  it("asigna el alcance como FlutterFlow", () => {
    expect(alcanceServicios("gerente")).toBe("todos");
    expect(alcanceServicios("director_comercial")).toBe("director");
    expect(alcanceServicios("coordinador_tecnico")).toBe("coordinador");
    expect(alcanceServicios("comercial")).toBe("comercial");
    expect(alcanceServicios("distribuidores")).toBe("comercial");
  });
  it("el comercial ve los suyos y los de sus colaboradores", () => {
    const u = { id: 5, rol: "comercial", colaboradores: [7] };
    expect(servicioEnAlcance(base({ comercial_id: 7 }), u)).toBe(true);
    expect(servicioEnAlcance(base({ comercial_id: 8 }), u)).toBe(false);
  });
  it("el coordinador solo ve los que coordina", () => {
    const u = { id: 5, rol: "coordinador_servicio", colaboradores: [] };
    expect(servicioEnAlcance(base({ comercial_id: 5 }), u)).toBe(false);
    expect(servicioEnAlcance(base({ coordinador_id: 5 }), u)).toBe(true);
  });
});

describe("filtros de la lista", () => {
  const lista = [
    base({ id: 1, consecutivo: "FJuaPerGara10", created_at: "2026-03-02T03:00:00+00:00", estado_visita: "Agendado" }),
    base({ id: 2, consecutivo: "FAnaRuiInst11", created_at: "2026-03-02T15:00:00+00:00", tipo_de_servicio: "garantia_sin_pedido" }),
  ];
  it("filtra por día en Bogotá", () => {
    expect(diaBogota("2026-03-02T03:00:00+00:00")).toBe("2026-03-01");
    expect(filtrarServicios(lista, { ...sinFiltros, fecha: "2026-03-02" }).map((s) => s.id)).toEqual([2]);
  });
  it("busca por consecutivo y combina filtros", () => {
    expect(filtrarServicios(lista, { ...sinFiltros, q: "inst" }).map((s) => s.id)).toEqual([2]);
    expect(filtrarServicios(lista, { ...sinFiltros, estado: "Agendado" }).map((s) => s.id)).toEqual([1]);
    expect(filtrarServicios(lista, { ...sinFiltros, sinAsignar: true }).map((s) => s.id)).toEqual([2]);
  });
});

describe("acciones por rol", () => {
  it("respeta los roles del detalle", () => {
    expect(puedeEditarPedido("tecnico")).toBe(false);
    expect(puedeEditarPedido("comercial")).toBe(true);
    expect(puedeCerrar("gerente")).toBe(true);
    expect(puedeCerrar("comercial")).toBe(false);
    expect(puedeAprobarLogistica("auxiliar_novedades")).toBe(true);
    expect(puedeBorrarServicio("mac")).toBe(false);
  });
});

describe("buscar servicio cerrado", () => {
  it("valida como FlutterFlow", async () => {
    const { validarBusquedaCerrado } = await import("./servicios");
    expect(validarBusquedaCerrado("abc")).toMatch(/6/);
    expect(validarBusquedaCerrado("FJua*Per")).toMatch(/signos/);
    expect(validarBusquedaCerrado("Pérez 10-2")).toBeNull();
  });
  it("aplica el alcance de buscar_servicio", async () => {
    const { cerradoEnAlcance, camposBusquedaCerrado } = await import("./servicios");
    expect(cerradoEnAlcance({ comercial_id: 1, coordinador_id: 2 }, { id: 9, rol: "ecommerce" })).toBe(true);
    expect(cerradoEnAlcance({ comercial_id: 1, coordinador_id: 2 }, { id: 9, rol: "comercial" })).toBe(false);
    expect(cerradoEnAlcance({ comercial_id: 1, coordinador_id: 9 }, { id: 9, rol: "comercial" })).toBe(true);
    expect(camposBusquedaCerrado("comercial")).not.toContain("asesor_nombre");
  });
});

describe("aprobaciones", () => {
  it("abre con el tipo del rol y filtra por rango de fechas", async () => {
    const { tipoAprobacionInicial, filtrarAprobaciones } = await import("./servicios");
    expect(tipoAprobacionInicial("auxiliar_novedades")).toBe("logistica");
    expect(tipoAprobacionInicial("coordinador_servicio")).toBeNull();
    const lista = [
      base({ id: 1, created_at: "2026-03-01T15:00:00+00:00", estado: true }),
      base({ id: 2, created_at: "2026-03-05T15:00:00+00:00", estado: false }),
    ];
    const f = { q: "", estadoServicio: "" as const, desde: "2026-03-02", hasta: "2026-03-31", asesorMac: null };
    expect(filtrarAprobaciones(lista, f).map((s) => s.id)).toEqual([2]);
    expect(filtrarAprobaciones(lista, { ...f, desde: "", estadoServicio: "Abiertos" }).map((s) => s.id)).toEqual([1]);
  });
});

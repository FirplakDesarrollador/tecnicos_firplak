import { describe, expect, it } from "vitest";
import { agruparModulos, filtrarModulos, GRUPOS_MODULOS, leerUsos, necesitaMas, principalesInferiores } from "./navegacion";
import { MODULOS, modulosVisibles } from "./permisos";

describe("navegación", () => {
  it("todo módulo tiene grupo", () => {
    for (const m of MODULOS) expect(GRUPOS_MODULOS.some((g) => g.modulos.includes(m.id))).toBe(true);
  });
  it("agrupa sin grupos vacíos y sin perder módulos", () => {
    const mods = modulosVisibles("desarrollador");
    const grupos = agruparModulos(mods);
    expect(grupos.flatMap((g) => g.modulos).length).toBe(mods.length);
    expect(grupos.every((g) => g.modulos.length > 0)).toBe(true);
    expect(agruparModulos([{ id: "nuevo" }])[0].titulo).toBe("Otros");
  });
  it("Más solo cuando los módulos no caben con Inicio", () => {
    expect(necesitaMas(4)).toBe(false);
    expect(necesitaMas(5)).toBe(true);
    const cuatro = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(principalesInferiores(cuatro).length).toBe(4);
  });
  it("prefiere los más usados y conserva el orden del menú", () => {
    const mods = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id }));
    expect(principalesInferiores(mods).map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(principalesInferiores(mods, { f: 5, d: 2, a: 1 }).map((m) => m.id)).toEqual(["a", "d", "f"]);
  });
  it("busca y lee usos guardados", () => {
    expect(filtrarModulos(MODULOS, "agenda").map((m) => m.id)).toContain("agenda-tecnicos");
    expect(leerUsos('{"a":2,"b":"x","c":-1}')).toEqual({ a: 2 });
    expect(leerUsos("no json")).toEqual({});
  });
});

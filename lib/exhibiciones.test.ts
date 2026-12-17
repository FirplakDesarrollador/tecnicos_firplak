import { describe, expect, it } from "vitest";
import { filtrarSalas, haceMeses, salaEnAlcance, validarSala, type DatosSala, type Sala } from "./exhibiciones";

const s = (x: Partial<Sala>): Sala => ({ id: 1, cliente_tipo: "Distribuidor", asesor_id: null, ...x }) as Sala;

describe("exhibiciones", () => {
  it("el comercial solo ve sus salas; otros ven distribuidores y propias", () => {
    const comercial = { id: 3, rol: "comercial", colaboradores: [4] };
    expect(salaEnAlcance(s({ asesor_id: 4 }), comercial)).toBe(true);
    expect(salaEnAlcance(s({ asesor_id: 5 }), comercial)).toBe(false);
    expect(salaEnAlcance(s({ cliente_tipo: "Constructor" }), { id: 1, rol: "gerente", colaboradores: [] })).toBe(false);
  });
  it("filtra por meses sin mantenimiento", () => {
    expect(haceMeses("2026-05-31", 3)).toBe("2026-03-03");
    const lista = [
      s({ id: 1, ultimo_mantenimiento_fecha_cierre: null }),
      s({ id: 2, ultimo_mantenimiento_fecha_cierre: "2026-01-10" }),
      s({ id: 3, ultimo_mantenimiento_fecha_cierre: "2026-05-10" }),
    ];
    const f = { q: "", asesor: null, mantenimiento: "" };
    expect(filtrarSalas(lista, { ...f, mantenimiento: "ninguno" }, "2026-06-01").map((x) => x.id)).toEqual([1]);
    expect(filtrarSalas(lista, { ...f, mantenimiento: "3" }, "2026-06-01").map((x) => x.id)).toEqual([2]);
  });
  it("valida el formulario de la sala", () => {
    const d: DatosSala = {
      nombre: "Sala", contacto: "José Pérez", telefono: "3001234567", direccion: "Cra 1", nit: "900123-1", ciudadId: 1,
      activo: true, popBanos: false, popCocinas: false, popLabores: false, popHidros: false, popNoAplica: false, permiteExhibir: false, asesorId: null,
    };
    expect(validarSala(d)).toEqual({});
    expect(validarSala({ ...d, ciudadId: null, nit: "12" })).toMatchObject({ ciudadId: expect.any(String), nit: expect.any(String) });
  });
});

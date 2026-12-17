import { describe, expect, it } from "vitest";
import {
  alcanceHistorial,
  destinosInferiores,
  esRolConocido,
  moduloDeRuta,
  modulosDelRol,
  puedeAbrirRuta,
  puedeVerModulo,
} from "./permisos";

describe("permisos por rol", () => {
  it("un rol desconocido o vacío no ve módulos", () => {
    expect(modulosDelRol(null)).toEqual([]);
    expect(modulosDelRol("gerencia")).toEqual([]);
    expect(esRolConocido("visitante")).toBe(true);
    expect(modulosDelRol("visitante")).toEqual([]);
  });

  it("el técnico ve Mi agenda e Historial, en el orden del menú", () => {
    expect(modulosDelRol("tecnico").map((m) => m.id)).toEqual(["mi-agenda", "historial"]);
  });

  it("los distribuidores ven solicitar, abiertos y cerrados", () => {
    expect(modulosDelRol("distribuidores").map((m) => m.id)).toEqual([
      "solicitar-servicio",
      "servicios-abiertos",
      "servicios-cerrados",
    ]);
  });

  it("protege las subrutas del módulo", () => {
    expect(moduloDeRuta("/mi-agenda/12")?.id).toBe("mi-agenda");
    expect(puedeAbrirRuta("comercial", "/mi-agenda/12")).toBe(false);
    expect(puedeAbrirRuta("comercial", "/login")).toBe(true);
    expect(puedeVerModulo("desarrollador", "administracion")).toBe(true);
    expect(puedeVerModulo("mac", "administracion")).toBe(false);
  });

  it("la barra inferior no lleva módulos solo de escritorio y tiene máximo tres", () => {
    expect(destinosInferiores("desarrollador").length).toBeLessThanOrEqual(3);
    expect(destinosInferiores("coordinador_comercial").some((m) => m.soloEscritorio)).toBe(false);
  });

  it("alcance del historial", () => {
    expect(alcanceHistorial("tecnico")).toBe("propio");
    expect(alcanceHistorial("tecnico_externo")).toBe("propio");
    expect(alcanceHistorial("supervisor_externo")).toBe("externos");
    expect(alcanceHistorial("mac")).toBe("todos");
  });
});

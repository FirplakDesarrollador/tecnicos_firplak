import { describe, expect, it } from "vitest";
import { productosDeSolicitud, tipoDeSolicitud, urlDocumentoSolicitud } from "./solicitudes";
import { MODULOS_CONSTRUIDOS, modulosVisibles, puedeVerModulo } from "./permisos";

describe("solicitudes de clientes", () => {
  it("convierte el tipo del formulario público", () => {
    expect(tipoDeSolicitud("Instalación")).toBe("instalacion");
    expect(tipoDeSolicitud("Otra cosa")).toBe("");
  });
  it("lee los productos libres y los enlaces", () => {
    const p = productosDeSolicitud([{ grupo: "BANO", medida: "60", cantidadPersonas: 2, tieneCalentadorGas: true }]);
    expect(p[0].detalle).toEqual(["Personas: 2", "Tiene calentador a gas"]);
    expect(productosDeSolicitud("x")).toEqual([]);
    expect(urlDocumentoSolicitud("http://a.com/x")).toBeNull();
  });
  it("los módulos fuera del menú no salen en el menú pero se pueden abrir", () => {
    const menu = modulosVisibles("desarrollador").map((m) => m.id);
    expect(menu).not.toContain("solicitudes");
    expect(menu).not.toContain("quejas");
    expect(menu).not.toContain("seguimiento-pedidos");
    expect(puedeVerModulo("mac", "solicitudes")).toBe(true);
    expect(puedeVerModulo("distribuidores", "solicitudes")).toBe(false);
    expect(MODULOS_CONSTRUIDOS).toContain("solicitudes");
  });
});

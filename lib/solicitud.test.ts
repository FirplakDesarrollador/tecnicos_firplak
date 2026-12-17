import { describe, expect, it } from "vitest";
import {
  aprobacionesIniciales,
  armarConsecutivo,
  asesorMac,
  permiteFacturado,
  requiereDecisionCliente,
  requiereRepuestos,
  validarClienteFinal,
  validarSolicitud,
  type BorradorSolicitud,
} from "./solicitud";

const base: BorradorSolicitud = {
  tipo: "mantenimiento",
  canal: "canal_ditribuidor",
  numeroPedido: "",
  facturado: false,
  decisionCliente: null,
  aplicaClienteFinal: false,
  lugar: { id: 1, direccion: "Calle 1", contacto: "Ana", telefono: "300", coordinadorId: 2 },
  clienteFinal: null,
  productos: [{ id: 5, cantidad: 1 }],
  repuestos: [],
  observaciones: "x".repeat(30),
};

describe("solicitar servicio", () => {
  it("arma el consecutivo como FlutterFlow", () => {
    expect(
      armarConsecutivo({ nombres: "Laura", apellidos: "Gómez", tipo: "mantenimiento", numero: 812, facturado: false }),
    ).toBe("LauGómMant812");
    expect(
      armarConsecutivo({ nombres: "Jo", apellidos: "Ruiz", tipo: "entrega", numero: 9, facturado: true }),
    ).toBe("FJoRuiEntr9");
  });

  it("decide aprobaciones y si aplica técnico", () => {
    expect(aprobacionesIniciales("instalacion", false).aprobacion_director.estado).toBe("Pendiente");
    expect(aprobacionesIniciales("instalacion", true).aprobacion_director.estado).toBe("No_aplica");
    expect(aprobacionesIniciales("mantenimiento", false).aprobacion_director.estado).toBe("No_aplica");
    const q = aprobacionesIniciales("quebrados_logistica", false);
    expect(q.aprobacion_logistica.estado).toBe("Pendiente");
    expect(q.aplica_tecnico).toBe(false);
    expect(aprobacionesIniciales("garantia_sin_pedido", false).aprobacion_mac.estado).toBe("Pendiente");
  });

  it("muestra los campos según el tipo", () => {
    expect(permiteFacturado("visita_instalacion")).toBe(true);
    expect(permiteFacturado("garantia_sin_pedido")).toBe(false);
    expect(requiereRepuestos("mantenimiento_con_kit")).toBe(true);
    expect(requiereRepuestos("mantenimiento")).toBe(false);
    expect(requiereDecisionCliente("quebrados_logistica")).toBe(true);
  });

  it("asesor mac salvo los excluidos", () => {
    expect(asesorMac({ id: 40, rol: "mac" })).toBe(40);
    expect(asesorMac({ id: 26, rol: "mac" })).toBeNull();
    expect(asesorMac({ id: 40, rol: "comercial" })).toBeNull();
  });

  it("valida la solicitud", () => {
    expect(validarSolicitud(base)).toEqual([]);
    expect(validarSolicitud({ ...base, productos: [] })).toContain("Agrega al menos un producto.");
    expect(validarSolicitud({ ...base, tipo: "mantenimiento_con_kit" })).toContain(
      "Este tipo de servicio necesita al menos un repuesto.",
    );
    expect(validarSolicitud({ ...base, canal: "canal_propio_ecommerce", lugar: null })).toContain(
      "Elige o crea el cliente final.",
    );
    expect(validarSolicitud({ ...base, observaciones: "corto" }).length).toBe(1);
  });

  it("valida el cliente final", () => {
    expect(
      validarClienteFinal({ cedula: "12345", nombre: "Ana Pérez", direccion: "Calle 10 # 4-5", telefono: "3001234", correo: "ana@correo.co", ciudadId: 1 }),
    ).toEqual({});
    const e = validarClienteFinal({ cedula: "12a", nombre: "A1", direccion: "x", telefono: "1", correo: "a", ciudadId: null });
    expect(Object.keys(e).sort()).toEqual(["cedula", "ciudad", "correo", "direccion", "nombre", "telefono"]);
  });
});

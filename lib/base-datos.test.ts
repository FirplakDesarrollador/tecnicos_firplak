import { describe, expect, it } from "vitest";
import { filtrarConsumidores, validarCiudad, validarCliente, validarEdicionConsumidor, validarNuevaSala } from "./base-datos";

describe("base de datos", () => {
  it("valida ciudad y cliente como los modales de FlutterFlow", () => {
    expect(validarCiudad({ pais: "Colombia", departamento: "Antioquia", ciudad: "Medellín", zonaId: 1 })).toEqual({});
    expect(validarCiudad({ pais: "Co", departamento: "Antioquia", ciudad: "Medellín 2", zonaId: null })).toMatchObject({
      pais: expect.any(String),
      ciudad: expect.any(String),
      zonaId: expect.any(String),
    });
    expect(validarCliente({ tipo: "Distribuidor", nit: "900123456", nombre: "Ferretería" })).toEqual({});
    expect(validarCliente({ tipo: "Propio", nit: "900-1", nombre: "Fe" })).toMatchObject({ tipo: expect.any(String), nit: expect.any(String) });
  });
  it("valida la nueva sala y la edición del cliente final", () => {
    const sala = { clienteId: 1, nombre: "Sala Norte", direccion: "Calle 10 # 5-20", contacto: "Ana Ruiz", telefono: "+573001234", ciudadId: 2, asesorId: 3 };
    expect(validarNuevaSala(sala)).toEqual({});
    expect(validarNuevaSala({ ...sala, asesorId: null })).toHaveProperty("asesorId");
    const c = { nombre: "Ana", telefono: "300 123 45", direccion: "Calle 10 # 5", referencia: "", correo: "ana@correo.co", ciudadId: 1 };
    expect(validarEdicionConsumidor(c)).toEqual({});
  });
  it("busca clientes finales por cédula o nombre", () => {
    const l = [{ id: 1, contacto: "Ana Ruiz", cedula: "1037", direccion: null, ciudad: null, telefono: null, correo_electronico: null }];
    expect(filtrarConsumidores(l, "1037").length).toBe(1);
    expect(filtrarConsumidores(l, "zzz").length).toBe(0);
  });
});

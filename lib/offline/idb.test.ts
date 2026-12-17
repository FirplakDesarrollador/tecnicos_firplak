import { beforeEach, describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import { crearAlmacenIdb } from "./idb";
import { encolarEntrada } from "./motor";
import { instantaneaVacia, type TecnicoLocal } from "./tipos";
import type { Visita } from "../visitas";

const tecnico: TecnicoLocal = {
  id: 10,
  nombre: "Ana Técnico",
  rol: "tecnico",
  correo: "ana@firplak.com",
  nombres: "Ana",
  apellidos: "Técnico",
};

const FIRMA =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function visita(): Visita {
  return {
    id: 4,
    tecnico_id: 10,
    servicio_id: 8,
    estado: true,
    recurrente: false,
    dia_recurrente: null,
    nombre: "Visita",
    reagendado: false,
    personal: false,
    fecha_hora_inicio: "2026-12-17T08:00:00.000",
    fecha_hora_fin: "2026-12-17T10:00:00.000",
    fecha_hora_inicio_real: "2026-12-17T13:00:00.000",
    fecha_hora_fin_real: null,
    ocurriendo: true,
    entrega_parcial: false,
    created_at: null,
    consecutivo: "SV-9",
    tipo_de_servicio: "garantia",
    ubicacion_ciudad: null,
    ubicacion_direccion: null,
    ubicacion_contacto: null,
    ubicacion_telefono: null,
    ubicacion_nombre: null,
    consumidor_ciudad: null,
    consumidor_direccion: null,
    consumidor_descripcion_direccion: null,
    consumidor_contacto: null,
    consumidor_telefono: null,
    diagnostico_servicio: "Diagnóstico ya escrito con el detalle que pide el formulario.",
    documentos_diagnostico: null,
    trabajo_realizado_servicio: "Trabajo ya escrito con el detalle que pide el formulario.",
    documentos_trabajo_realizado: null,
    nombre_persona_recibe: null,
    telefono_persona_recibe: null,
    cedula_persona_recibe: null,
    correo_persona_recibe: null,
  };
}

beforeEach(async () => {
  await new Promise<void>((resolve) => {
    const pedido = indexedDB.deleteDatabase("tecnicos-firplak");
    pedido.onsuccess = () => resolve();
    pedido.onerror = () => resolve();
    pedido.onblocked = () => resolve();
  });
});

describe("IndexedDB", () => {
  it("conserva visitas, cola, foto y firma después de cerrar la base", async () => {
    const primero = crearAlmacenIdb();
    await primero.guardarSesion({ usuarioAuthId: "abc-123", tecnico, guardadoEn: 1 });
    await primero.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [visita()] });
    await primero.guardarArchivo({
      id: "foto",
      nombre: "puerta.jpg",
      tipo: "image/jpeg",
      clase: "imagen",
      blob: new Blob(["bytes-de-la-foto"], { type: "image/jpeg" }),
      creadoEn: 1,
    });
    await encolarEntrada(
      primero,
      {
        tipo: "finalizar_visita",
        visitaId: 4,
        entregaParcial: false,
        nombre: "María Restrepo",
        cedula: "1234567890",
        correo: "maria@correo.com",
        telefono: "3001234567",
        firmaBase64: FIRMA,
      },
      tecnico,
      { ahora: Date.parse("2026-12-17T18:00:00.000Z"), nuevoId: () => "op-cierre" },
    );

    const segundo = crearAlmacenIdb();
    const sesion = await segundo.leerSesion();
    expect(sesion?.usuarioAuthId).toBe("abc-123");
    expect(sesion?.tecnico.nombre).toBe("Ana Técnico");
    const snap = await segundo.leerInstantanea(10);
    expect(snap.visitas[0].estado).toBe(false);
    expect(snap.firmas[4]).toBe(FIRMA);
    const cola = await segundo.listarCola();
    expect(cola).toHaveLength(1);
    expect(cola[0].operacion.tipo).toBe("finalizar_visita");
    const firmaId =
      cola[0].operacion.tipo === "finalizar_visita" ? cola[0].operacion.firmaArchivoId : "";
    expect(await (await segundo.leerArchivo(firmaId))?.blob.text()).toBe(FIRMA);
    expect(await (await segundo.leerArchivo("foto"))?.blob.text()).toBe("bytes-de-la-foto");

    await segundo.limpiar();
    expect(await segundo.leerSesion()).toBeNull();
    expect(await segundo.listarCola()).toHaveLength(0);
    expect(await segundo.leerArchivo("foto")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { crearAlmacenMemoria, type AlmacenOffline } from "./almacen";
import { aplicarOperacion, compactarCola, debeIntegrar, fusionarAgenda } from "./aplicar";
import { encolarEntrada, correrSincronizacion, integrarAgenda } from "./motor";
import { marcaEstable, urlLocalArchivo, instantaneaVacia, type ItemCola, type TecnicoLocal } from "./tipos";
import { rutaEstable, type TransporteSync } from "./sincronizar";
import { ahoraBogota } from "../fechas";
import type { Visita } from "../visitas";

const FIRMA =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const tecnico: TecnicoLocal = {
  id: 10,
  nombre: "Ana Técnico",
  rol: "tecnico",
  correo: "ana@firplak.com",
  nombres: "Ana",
  apellidos: "Técnico",
};

function visita(parcial: Partial<Visita> = {}): Visita {
  return {
    id: 1,
    tecnico_id: 10,
    servicio_id: 100,
    estado: true,
    recurrente: false,
    dia_recurrente: null,
    nombre: "Visita",
    reagendado: false,
    personal: false,
    fecha_hora_inicio: "2026-12-17T08:00:00.000",
    fecha_hora_fin: "2026-12-17T10:00:00.000",
    fecha_hora_inicio_real: null,
    fecha_hora_fin_real: null,
    ocurriendo: false,
    entrega_parcial: false,
    created_at: null,
    consecutivo: "SV-1",
    tipo_de_servicio: "garantia",
    ubicacion_ciudad: "Medellín",
    ubicacion_direccion: "Calle 1",
    ubicacion_contacto: "Sala",
    ubicacion_telefono: "111",
    ubicacion_nombre: null,
    consumidor_ciudad: null,
    consumidor_direccion: null,
    consumidor_descripcion_direccion: null,
    consumidor_contacto: null,
    consumidor_telefono: null,
    diagnostico_servicio: null,
    documentos_diagnostico: null,
    trabajo_realizado_servicio: null,
    documentos_trabajo_realizado: null,
    nombre_persona_recibe: null,
    telefono_persona_recibe: null,
    cedula_persona_recibe: null,
    correo_persona_recibe: null,
    ...parcial,
  };
}

function ids() {
  let n = 0;
  return () => `id-${++n}`;
}

const AHORA = ahoraBogota(Date.parse("2026-12-17T18:00:00.000Z"));

describe("marca estable y urls locales", () => {
  it("repite la misma ruta para el mismo archivo", () => {
    const a = rutaEstable("SV-1", "op-1", { id: "a", nombre: "foto.jpg", clase: "imagen" }, undefined);
    const b = rutaEstable("SV-1", "op-1", { id: "a", nombre: "foto.jpg", clase: "imagen" }, undefined);
    expect(a).toBe(b);
    expect(a).toBe(`SV-1/documentos/${marcaEstable("op-1", "a")}.jpg`);
    expect(urlLocalArchivo("a", "mi foto.jpg")).toBe("local://a/mi_foto.jpg");
  });
});

describe("aplicar en la copia local", () => {
  it("recorre el flujo de la visita y deja la firma guardada", async () => {
    const almacen = crearAlmacenMemoria();
    const nuevoId = ids();
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [visita()] });
    await almacen.guardarCatalogo([{ id: 7, defecto: "Poros", planta: "Muebles" }]);

    const inicio = await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, {
      ahora: AHORA,
      nuevoId,
    });
    expect(inicio).toMatchObject({ ok: true, mensaje: "Iniciaste el servicio." });

    const foto = new Blob(["foto"], { type: "image/jpeg" });
    await almacen.guardarArchivo({
      id: "foto-1",
      nombre: "antes.jpg",
      tipo: "image/jpeg",
      clase: "imagen",
      blob: foto,
      creadoEn: AHORA,
    });
    const diagnostico = await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Se encontró un poro en la puerta del mueble de la sala.",
        archivos: [{ id: "foto-1", nombre: "antes.jpg", tipo: "image/jpeg", clase: "imagen" }],
      },
      tecnico,
      { ahora: AHORA, nuevoId, catalogoIds: [7] },
    );
    expect(diagnostico).toMatchObject({ ok: true, calidad: true });

    const defecto = await encolarEntrada(
      almacen,
      { tipo: "agregar_defecto", visitaId: 1, defectoId: 7 },
      tecnico,
      { ahora: AHORA, nuevoId, catalogoIds: [7] },
    );
    expect(defecto.ok).toBe(true);

    const trabajo = await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "trabajo_realizado_servicio",
        contenido: "Se reparó el poro y se dejó el mueble nivelado y limpio.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );
    expect(trabajo.ok).toBe(true);

    const cierre = await encolarEntrada(
      almacen,
      {
        tipo: "finalizar_visita",
        visitaId: 1,
        entregaParcial: false,
        nombre: "María Restrepo",
        cedula: "1234567890",
        correo: "maria@correo.com",
        telefono: "3001234567",
        firmaBase64: FIRMA,
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );
    expect(cierre).toMatchObject({ ok: true, mensaje: "Finalizaste la visita." });

    const snap = await almacen.leerInstantanea(10);
    const guardada = snap.visitas[0];
    expect(guardada.ocurriendo).toBe(false);
    expect(guardada.estado).toBe(false);
    expect(guardada.diagnostico_servicio).toContain("poro");
    expect(guardada.documentos_diagnostico?.[0]).toContain("local://foto-1/");
    expect(snap.defectosPorVisita[1]).toEqual([7]);
    expect(snap.firmas[1]).toBe(FIRMA);
    expect(guardada.nombre_persona_recibe).toBe("María Restrepo");
    expect(guardada.fecha_hora_fin_real).toBe("2026-12-17T13:00:00.000");

    const cola = await almacen.listarCola();
    expect(cola.map((item) => item.operacion.tipo)).toEqual([
      "iniciar_visita",
      "guardar_comentario",
      "agregar_defecto",
      "guardar_comentario",
      "finalizar_visita",
    ]);
    const firma = await almacen.leerArchivo(
      cola.find((item) => item.operacion.tipo === "finalizar_visita")!.operacion.tipo === "finalizar_visita"
        ? (cola.find((item) => item.operacion.tipo === "finalizar_visita")!.operacion as { firmaArchivoId: string })
            .firmaArchivoId
        : "",
    );
    expect(await firma?.blob.text()).toBe(FIRMA);
    expect(await (await almacen.leerArchivo("foto-1"))?.blob.text()).toBe("foto");
  });

  it("no encola un paso que todavía no corresponde", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [visita()] });
    const r = await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Texto largo suficiente para pasar la validación mínima.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA },
    );
    expect(r.ok).toBe(false);
    expect(await almacen.listarCola()).toHaveLength(0);
  });
});

describe("eventos personales", () => {
  it("crea y elimina en local sin dejar nada por subir si no alcanzó a sincronizarse", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.reemplazarInstantanea(instantaneaVacia(10));
    const creado = await encolarEntrada(
      almacen,
      {
        tipo: "crear_evento",
        evento: {
          nombre: "Clase de inglés",
          recurrente: false,
          fechaInicio: "2026-12-18",
          fechaFin: null,
          horaInicio: 9,
          minutoInicio: 0,
          horaFin: 10,
          minutoFin: 0,
          dias: [],
        },
      },
      tecnico,
      { ahora: AHORA, nuevoId: ids() },
    );
    expect(creado.ok).toBe(true);
    const snap = await almacen.leerInstantanea(10);
    expect(snap.visitas).toHaveLength(1);
    expect(snap.visitas[0].id).toBeLessThan(0);
    expect(snap.visitas[0].personal).toBe(true);

    const quitado = await encolarEntrada(
      almacen,
      { tipo: "eliminar_evento", visitaId: snap.visitas[0].id },
      tecnico,
      { ahora: AHORA },
    );
    expect(quitado.ok).toBe(true);
    expect((await almacen.leerInstantanea(10)).visitas).toHaveLength(0);
    expect(await almacen.listarCola()).toHaveLength(0);
  });

  it("rechaza un evento que se cruza con una visita", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [visita()] });
    const r = await encolarEntrada(
      almacen,
      {
        tipo: "crear_evento",
        evento: {
          nombre: "Almuerzo",
          recurrente: false,
          fechaInicio: "2026-12-17",
          fechaFin: null,
          horaInicio: 8,
          minutoInicio: 30,
          horaFin: 9,
          minutoFin: 30,
          dias: [],
        },
      },
      tecnico,
      { ahora: AHORA },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.cruces?.length).toBeGreaterThan(0);
  });
});

describe("fusión con el servidor", () => {
  it("no pisa una visita con cambios pendientes y conserva el historial", () => {
    const local = instantaneaVacia(10);
    const abierta = visita({ id: 1, diagnostico_servicio: "Texto local que todavía no sube." });
    const cerrada = visita({ id: 2, estado: false, fecha_hora_fin_real: "2026-12-16T15:00:00.000" });
    local.visitas = [abierta, cerrada];
    const servidor = [
      visita({ id: 1, diagnostico_servicio: null }),
      visita({ id: 3, nombre: "Nueva del servidor" }),
    ];
    const mezclada = fusionarAgenda(local, servidor, [
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "x".repeat(30),
        consecutivo: "SV-1",
        archivos: [],
      },
    ]);
    const porId = new Map(mezclada.visitas.map((v) => [v.id, v]));
    expect(porId.get(1)?.diagnostico_servicio).toContain("local");
    expect(porId.get(2)?.estado).toBe(false);
    expect(porId.get(3)?.nombre).toBe("Nueva del servidor");
  });

  it("ignora una carga más vieja que la última integración", () => {
    expect(debeIntegrar(10, null)).toBe(true);
    expect(debeIntegrar(10, 10)).toBe(false);
    expect(debeIntegrar(11, 10)).toBe(true);
  });

  it("integrarAgenda respeta la marca de tiempo", async () => {
    const almacen = crearAlmacenMemoria();
    await integrarAgenda(almacen, tecnico, [visita({ nombre: "Primera" })], 5);
    await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, { ahora: AHORA });
    const aplicada = await integrarAgenda(almacen, tecnico, [visita({ nombre: "Vieja", ocurriendo: false })], 5);
    expect(aplicada).toBe(false);
    const snap = await almacen.leerInstantanea(10);
    expect(snap.visitas[0].nombre).toBe("Primera");
    expect(snap.visitas[0].ocurriendo).toBe(true);
    await integrarAgenda(almacen, tecnico, [visita({ id: 4, nombre: "Otra" })], 6);
    const luego = await almacen.leerInstantanea(10);
    expect(luego.visitas.find((v) => v.id === 1)?.ocurriendo).toBe(true);
    expect(luego.visitas.find((v) => v.id === 4)?.nombre).toBe("Otra");
  });
});

describe("sincronización", () => {
  function transporte(opciones: { fallarArchivo?: string; fallarTrasComentario?: boolean; archivoVacio?: string } = {}) {
    const llamadas: string[] = [];
    let comentarios = 0;
    const t: TransporteSync = {
      async iniciarVisita() {
        llamadas.push("iniciar");
        return { ok: true };
      },
      async subirArchivo(entrada) {
        llamadas.push(`subir:${entrada.nombre}`);
        if (opciones.archivoVacio === entrada.nombre) {
          return { ok: false, error: `No se pudo subir "${entrada.nombre}": el archivo quedó vacío.`, transitorio: false };
        }
        if (opciones.fallarArchivo === entrada.nombre && llamadas.filter((c) => c === `subir:${entrada.nombre}`).length === 1) {
          return { ok: false, error: "Se cortó la red al subir.", transitorio: true };
        }
        return { ok: true, url: `https://ejemplo.supabase.co/storage/v1/object/public/servicios/SV-1/documentos/${entrada.marcaMicros}.jpg` };
      },
      async guardarComentario(_op, documentos) {
        llamadas.push(`comentario:${documentos.join(",")}`);
        comentarios += 1;
        if (opciones.fallarTrasComentario && comentarios === 1) {
          return { ok: false, error: "Se cortó después de guardar.", transitorio: true };
        }
        if (comentarios > 1) llamadas.push("comentario-repetido");
        return { ok: true };
      },
      async agregarDefecto() {
        llamadas.push("defecto");
        return { ok: true };
      },
      async quitarDefecto() {
        llamadas.push("quitar-defecto");
        return { ok: true };
      },
      async finalizarVisita(_op, firma) {
        llamadas.push(`firma:${firma.slice(0, 12)}`);
        return { ok: true };
      },
      async crearEvento() {
        llamadas.push("crear-evento");
        return { ok: true, idRemoto: 50 };
      },
      async eliminarEvento(id) {
        llamadas.push(`eliminar:${id}`);
        return { ok: true };
      },
      async reprogramarVisita(op) {
        llamadas.push(`reprogramar:${op.visitaId}:${op.inicio}`);
        return { ok: true, idRemoto: 900 };
      },
    };
    return { t, llamadas, get comentarios() { return comentarios; } };
  }

  async function agendaLista(almacen: AlmacenOffline) {
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [visita()] });
    await almacen.guardarCatalogo([{ id: 7, defecto: "Poros", planta: "Muebles" }]);
  }

  it("sube en el orden del flujo y no repite archivos ya subidos", async () => {
    const almacen = crearAlmacenMemoria();
    await agendaLista(almacen);
    const nuevoId = ids();
    await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, { ahora: AHORA, nuevoId });
    await almacen.guardarArchivo({
      id: "f1",
      nombre: "a.jpg",
      tipo: "image/jpeg",
      clase: "imagen",
      blob: new Blob(["a"]),
      creadoEn: AHORA,
    });
    await almacen.guardarArchivo({
      id: "f2",
      nombre: "b.jpg",
      tipo: "image/jpeg",
      clase: "imagen",
      blob: new Blob(["b"]),
      creadoEn: AHORA,
    });
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Diagnóstico con dos fotos del poro en la puerta del mueble.",
        archivos: [
          { id: "f1", nombre: "a.jpg", tipo: "image/jpeg", clase: "imagen" },
          { id: "f2", nombre: "b.jpg", tipo: "image/jpeg", clase: "imagen" },
        ],
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );

    const red = transporte({ fallarArchivo: "b.jpg" });
    const primero = await correrSincronizacion(almacen, red.t, () => true);
    expect(primero.error).toContain("red");
    expect(primero.transitorio).toBe(true);
    expect(red.llamadas).toEqual(["iniciar", "subir:a.jpg", "subir:b.jpg"]);
    expect(await almacen.listarCola()).toHaveLength(1);
    expect(await (await almacen.leerArchivo("f1"))?.blob.text()).toBe("a");
    expect((await almacen.leerInstantanea(10)).visitas[0].ocurriendo).toBe(true);

    const segundo = await correrSincronizacion(almacen, red.t, () => true);
    expect(segundo.error).toBeNull();
    expect(segundo.pendientes).toBe(0);
    expect(red.llamadas).toEqual([
      "iniciar",
      "subir:a.jpg",
      "subir:b.jpg",
      "subir:b.jpg",
      expect.stringContaining("comentario:"),
    ]);
    expect(red.llamadas.filter((c) => c.startsWith("subir:a.jpg"))).toHaveLength(1);
    const urls = (await almacen.leerInstantanea(10)).visitas[0].documentos_diagnostico ?? [];
    expect(urls.every((url) => url.startsWith("https://"))).toBe(true);
    expect(await almacen.leerArchivo("f1")).toBeNull();
  });

  it("si el comentario quedó guardado y se perdió la respuesta, el reintento no lo duplica", async () => {
    const almacen = crearAlmacenMemoria();
    await agendaLista(almacen);
    await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, { ahora: AHORA, nuevoId: ids() });
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Diagnóstico que el servidor alcanzó a guardar antes del corte.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA, nuevoId: ids() },
    );
    const guardados = new Set<string>();
    let respuestasPerdidas = 0;
    const t = transporte();
    t.t.guardarComentario = async (op) => {
      const clave = `${op.visitaId}:${op.tipoComentario}`;
      if (guardados.has(clave)) return { ok: true };
      guardados.add(clave);
      respuestasPerdidas += 1;
      if (respuestasPerdidas === 1) return { ok: false, error: "Se cortó después de guardar.", transitorio: true };
      return { ok: true };
    };
    const fallo = await correrSincronizacion(almacen, t.t, () => true);
    expect(fallo.transitorio).toBe(true);
    expect(guardados.size).toBe(1);
    const bien = await correrSincronizacion(almacen, t.t, () => true);
    expect(bien.pendientes).toBe(0);
    expect(guardados.size).toBe(1);
  });

  it("no sigue con lo posterior si falla a mitad y conserva la firma", async () => {
    const almacen = crearAlmacenMemoria();
    await agendaLista(almacen);
    const nuevoId = ids();
    await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, { ahora: AHORA, nuevoId });
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Diagnóstico listo para subir cuando vuelva la señal del sitio.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "trabajo_realizado_servicio",
        contenido: "Se corrigió el poro y se dejó el mueble limpio y nivelado.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );
    const red = transporte();
    red.t.guardarComentario = async (op) =>
      op.tipoComentario === "diagnostico_servicio"
        ? { ok: false, error: "Sin señal.", transitorio: true }
        : { ok: true };
    const cierre = await encolarEntrada(
      almacen,
      {
        tipo: "finalizar_visita",
        visitaId: 1,
        entregaParcial: true,
        nombre: "María Restrepo",
        cedula: "1234567890",
        correo: "maria@correo.com",
        telefono: "3001234567",
        firmaBase64: FIRMA,
      },
      tecnico,
      { ahora: AHORA, nuevoId },
    );
    expect(cierre.ok).toBe(true);
    // El cierre se encoló, pero el comentario está antes. Al fallar el comentario no se envía la firma.
    const informe = await correrSincronizacion(almacen, red.t, () => true);
    expect(informe.transitorio).toBe(true);
    expect(red.llamadas.some((c) => c.startsWith("firma:"))).toBe(false);
    const cola = await almacen.listarCola();
    expect(cola.map((i) => i.operacion.tipo)).toEqual([
      "guardar_comentario",
      "guardar_comentario",
      "finalizar_visita",
    ]);
    const firmaId = (cola[2].operacion as { firmaArchivoId: string }).firmaArchivoId;
    expect(await (await almacen.leerArchivo(firmaId))?.blob.text()).toBe(FIRMA);
  });

  it("reemplaza el id local del evento al crearlo y borra con el id remoto", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    await almacen.reemplazarInstantanea(instantaneaVacia(10));
    await encolarEntrada(
      almacen,
      {
        tipo: "crear_evento",
        evento: {
          nombre: "Cita médica",
          recurrente: false,
          fechaInicio: "2026-12-20",
          fechaFin: null,
          horaInicio: 15,
          minutoInicio: 0,
          horaFin: 16,
          minutoFin: 0,
          dias: [],
        },
      },
      tecnico,
      { ahora: AHORA, nuevoId: () => "clave-evento" },
    );
    const red = transporte();
    await correrSincronizacion(almacen, red.t, () => true);
    expect((await almacen.leerInstantanea(10)).visitas[0].id).toBe(50);
    await encolarEntrada(almacen, { tipo: "eliminar_evento", visitaId: 50 }, tecnico, { ahora: AHORA });
    await correrSincronizacion(almacen, red.t, () => true);
    expect(red.llamadas).toEqual(["crear-evento", "eliminar:50"]);
    expect(await almacen.listarCola()).toHaveLength(0);
  });

  it("se detiene si se va la red antes de la siguiente operación", async () => {
    const almacen = crearAlmacenMemoria();
    await agendaLista(almacen);
    await encolarEntrada(almacen, { tipo: "iniciar_visita", visitaId: 1 }, tecnico, { ahora: AHORA });
    let enLinea = true;
    const red = transporte();
    const original = red.t.iniciarVisita.bind(red.t);
    red.t.iniciarVisita = async (op) => {
      enLinea = false;
      return original(op);
    };
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Este diagnóstico espera a que regrese la conexión del técnico.",
        archivos: [],
      },
      tecnico,
      { ahora: AHORA },
    );
    const informe = await correrSincronizacion(almacen, red.t, () => enLinea);
    expect(informe.pendientes).toBe(1);
    expect(red.llamadas).toEqual(["iniciar"]);
  });
});

describe("compactar cola", () => {
  it("quita el par crear y eliminar que no salió del dispositivo", () => {
    const alta: ItemCola = {
      id: "a",
      orden: 1,
      creadoEn: 1,
      intentos: 0,
      ultimoError: null,
      avance: {},
      operacion: {
        tipo: "crear_evento",
        clave: "c1",
        idLocal: -1,
        nombre: "Bloqueo",
        recurrente: false,
        dias: [],
        inicio: "2026-12-18T09:00:00.000",
        fin: "2026-12-18T10:00:00.000",
      },
    };
    const baja: ItemCola = {
      id: "b",
      orden: 2,
      creadoEn: 2,
      intentos: 0,
      ultimoError: null,
      avance: {},
      operacion: { tipo: "eliminar_evento", visitaId: -1, claveCreacion: "c1" },
    };
    const { cola, quitar } = compactarCola([alta, baja]);
    expect(cola).toHaveLength(0);
    expect(quitar.sort()).toEqual(["a", "b"]);
  });
});

describe("aplicar puro", () => {
  it("no muta la instantánea original", () => {
    const snap = { ...instantaneaVacia(10), visitas: [visita()] };
    const siguiente = aplicarOperacion(snap, {
      tipo: "iniciar_visita",
      visitaId: 1,
      fechaHoraInicioReal: "2026-12-17T13:00:00.000",
    });
    expect(snap.visitas[0].ocurriendo).toBe(false);
    expect(siguiente.visitas[0].ocurriendo).toBe(true);
  });
});

describe("reprogramar visita y archivos que no suben", () => {
  const entradaBase = {
    motivo: "El cliente pidió cambiar la fecha",
    observacion: "El cliente viaja y pidió adelantar la visita.",
    fecha: "2026-12-19",
    horaInicio: 10,
    minutoInicio: 0,
    horaFin: 12,
    minutoFin: 0,
  };
  const futura = () =>
    visita({ id: 5, fecha_hora_inicio: "2026-12-21T10:00:00.000", fecha_hora_fin: "2026-12-21T12:00:00.000" });

  function red() {
    const llamadas: string[] = [];
    const t: TransporteSync = {
      iniciarVisita: async () => ({ ok: true }),
      subirArchivo: async (e) => {
        llamadas.push(`subir:${e.nombre}`);
        return e.nombre === "video.MOV"
          ? { ok: false, error: "quedó vacío", transitorio: false }
          : { ok: true, url: `https://x/${e.nombre}` };
      },
      guardarComentario: async (op, docs) => {
        llamadas.push(`comentario:${op.visitaId}:${docs.length}`);
        return { ok: true };
      },
      agregarDefecto: async () => ({ ok: true }),
      quitarDefecto: async () => ({ ok: true }),
      finalizarVisita: async () => ({ ok: true }),
      crearEvento: async () => ({ ok: true, idRemoto: 1 }),
      eliminarEvento: async () => ({ ok: true }),
      reprogramarVisita: async (op) => {
        llamadas.push(`reprogramar:${op.visitaId}`);
        return { ok: true, idRemoto: 900 };
      },
    };
    return { t, llamadas };
  }

  it("cancela la visita local, crea la nueva con id local y al sincronizar toma el id del servidor", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [futura()] });
    const r = await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 5, ...entradaBase }, tecnico, {
      ahora: AHORA,
      nuevoId: ids(),
    });
    expect(r.ok).toBe(true);
    let snap = await almacen.leerInstantanea(10);
    const vieja = snap.visitas.find((v) => v.id === 5)!;
    expect(vieja.estado).toBe(false);
    expect(vieja.reagendado).toBe(true);
    const nueva = snap.visitas.find((v) => v.id < 0)!;
    expect(nueva.estado).toBe(true);
    expect(nueva.fecha_hora_inicio).toBe("2026-12-19T10:00:00.000");
    expect(nueva.servicio_id).toBe(100);

    const repetida = await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 5, ...entradaBase }, tecnico, { ahora: AHORA });
    expect(repetida.ok).toBe(true);
    expect(await almacen.listarCola()).toHaveLength(1);

    const { t, llamadas } = red();
    const informe = await correrSincronizacion(almacen, t, () => true);
    expect(informe.error).toBeNull();
    expect(llamadas).toEqual(["reprogramar:5"]);
    snap = await almacen.leerInstantanea(10);
    expect(snap.visitas.some((v) => v.id < 0)).toBe(false);
    expect(snap.visitas.find((v) => v.id === 900)?.fecha_hora_inicio).toBe("2026-12-19T10:00:00.000");
  });

  it("no deja reprogramar una visita iniciada, en el pasado ni cruzada con otra", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    const otra = visita({ id: 6, servicio_id: 101, fecha_hora_inicio: "2026-12-19T11:00:00.000", fecha_hora_fin: "2026-12-19T13:00:00.000" });
    const iniciada = visita({ id: 7, fecha_hora_inicio: "2026-12-21T10:00:00.000", fecha_hora_fin: "2026-12-21T12:00:00.000", fecha_hora_inicio_real: "2026-12-17T09:00:00.000", ocurriendo: true });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [futura(), otra, iniciada] });
    const cruce = await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 5, ...entradaBase }, tecnico, { ahora: AHORA });
    expect(cruce.ok).toBe(false);
    if (!cruce.ok) expect(cruce.cruces?.length).toBe(1);
    const pasado = await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 5, ...entradaBase, fecha: "2026-12-16" }, tecnico, { ahora: AHORA });
    expect(pasado.ok).toBe(false);
    const enCurso = await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 7, ...entradaBase, fecha: "2026-12-22" }, tecnico, { ahora: AHORA });
    expect(enCurso.ok).toBe(false);
    expect(await almacen.listarCola()).toHaveLength(0);
  });

  it("un archivo que el servidor rechaza no detiene los cambios de otras visitas y se puede quitar", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    const v1 = visita({ id: 1, fecha_hora_inicio_real: "2026-12-17T08:00:00.000", ocurriendo: true });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [v1, futura()] });
    await almacen.guardarArchivo({ id: "mov", nombre: "video.MOV", tipo: "video/quicktime", clase: "video", blob: new Blob([]), creadoEn: AHORA });
    await almacen.guardarArchivo({ id: "foto", nombre: "foto.jpg", tipo: "image/jpeg", clase: "imagen", blob: new Blob(["x"]), creadoEn: AHORA });
    await encolarEntrada(
      almacen,
      {
        tipo: "guardar_comentario",
        visitaId: 1,
        tipoComentario: "diagnostico_servicio",
        contenido: "Diagnóstico con un video del iPhone y una foto del mueble.",
        archivos: [
          { id: "mov", nombre: "video.MOV", tipo: "video/quicktime", clase: "video" },
          { id: "foto", nombre: "foto.jpg", tipo: "image/jpeg", clase: "imagen" },
        ],
      },
      tecnico,
      { ahora: AHORA, nuevoId: ids() },
    );
    await encolarEntrada(almacen, { tipo: "reprogramar_visita", visitaId: 5, ...entradaBase }, tecnico, { ahora: AHORA, nuevoId: () => "op-2" });

    const { t, llamadas } = red();
    const informe = await correrSincronizacion(almacen, t, () => true);
    expect(informe.error).toContain("vacío");
    expect(llamadas).toEqual(["subir:video.MOV", "reprogramar:5"]);
    const cola = await almacen.listarCola();
    expect(cola).toHaveLength(1);
    expect(cola[0].bloqueado).toBe(true);
    expect(cola[0].archivoFallido).toBe("mov");

    const { quitarArchivoFallido } = await import("./motor");
    expect(await quitarArchivoFallido(almacen, cola[0].id)).toBe(true);
    const segundo = await correrSincronizacion(almacen, t, () => true);
    expect(segundo.error).toBeNull();
    expect(segundo.pendientes).toBe(0);
    expect(llamadas.slice(2)).toEqual(["subir:foto.jpg", "comentario:1:1"]);
  });
});

describe("cerrar con pendientes y agendar la próxima visita", () => {
  const listaParaCerrar = () =>
    visita({
      fecha_hora_inicio_real: "2026-12-17T08:00:00.000",
      ocurriendo: true,
      diagnostico_servicio: "Diagnóstico ya escrito con el detalle que pide el formulario.",
      trabajo_realizado_servicio: "Trabajo ya escrito con el detalle que pide el formulario.",
    });
  const cierre = {
    tipo: "finalizar_visita" as const,
    visitaId: 1,
    entregaParcial: true,
    nombre: "María Restrepo",
    cedula: "1234567890",
    correo: "maria@correo.com",
    telefono: "3001234567",
    firmaBase64: FIRMA,
  };
  const proxima = {
    proximaFecha: "2026-12-19",
    proximaHoraInicio: 10,
    proximaMinutoInicio: 0,
    proximaHoraFin: 12,
    proximaMinutoFin: 0,
  };

  it("sin fecha cierra igual que hoy y no crea otra visita", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [listaParaCerrar()] });
    const r = await encolarEntrada(almacen, cierre, tecnico, { ahora: AHORA, nuevoId: ids() });
    expect(r).toMatchObject({ ok: true, mensaje: "Finalizaste la visita." });
    const snap = await almacen.leerInstantanea(10);
    expect(snap.visitas).toHaveLength(1);
    expect(snap.visitas[0].estado).toBe(false);
    expect(snap.visitas[0].reagendado).toBe(false);
    expect(snap.visitas[0].entrega_parcial).toBe(true);
    const cola = await almacen.listarCola();
    expect(cola[0].operacion.tipo).toBe("finalizar_visita");
    if (cola[0].operacion.tipo === "finalizar_visita") {
      expect(cola[0].operacion.idLocalNueva).toBeUndefined();
    }
  });

  it("con fecha cierra con firma, deja reagendado en false y crea la próxima visita", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [listaParaCerrar()] });
    const r = await encolarEntrada(almacen, { ...cierre, ...proxima }, tecnico, { ahora: AHORA, nuevoId: ids() });
    expect(r.ok).toBe(true);
    let snap = await almacen.leerInstantanea(10);
    const cerrada = snap.visitas.find((v) => v.id === 1)!;
    expect(cerrada.estado).toBe(false);
    expect(cerrada.reagendado).toBe(false);
    expect(cerrada.entrega_parcial).toBe(true);
    expect(cerrada.nombre_persona_recibe).toBe("María Restrepo");
    const nueva = snap.visitas.find((v) => v.id < 0)!;
    expect(nueva.estado).toBe(true);
    expect(nueva.servicio_id).toBe(100);
    expect(nueva.fecha_hora_inicio).toBe("2026-12-19T10:00:00.000");
    expect(nueva.fecha_hora_fin).toBe("2026-12-19T12:00:00.000");

    const repetida = await encolarEntrada(almacen, { ...cierre, ...proxima }, tecnico, { ahora: AHORA });
    expect(repetida.ok).toBe(true);
    expect(await almacen.listarCola()).toHaveLength(1);

    const t: TransporteSync = {
      iniciarVisita: async () => ({ ok: true }),
      subirArchivo: async () => ({ ok: true, url: "https://x" }),
      guardarComentario: async () => ({ ok: true }),
      agregarDefecto: async () => ({ ok: true }),
      quitarDefecto: async () => ({ ok: true }),
      finalizarVisita: async (op) => {
        expect(op.proximaFecha).toBe("2026-12-19");
        return { ok: true, idRemoto: 901 };
      },
      crearEvento: async () => ({ ok: true, idRemoto: 1 }),
      eliminarEvento: async () => ({ ok: true }),
      reprogramarVisita: async () => ({ ok: true, idRemoto: 1 }),
    };
    const informe = await correrSincronizacion(almacen, t, () => true);
    expect(informe.error).toBeNull();
    snap = await almacen.leerInstantanea(10);
    expect(snap.visitas.some((v) => v.id < 0)).toBe(false);
    expect(snap.visitas.find((v) => v.id === 901)?.fecha_hora_inicio).toBe("2026-12-19T10:00:00.000");
    expect(snap.visitas.find((v) => v.id === 1)?.reagendado).toBe(false);
  });

  it("no agenda la próxima si se cruza con otra visita abierta", async () => {
    const almacen = crearAlmacenMemoria();
    const otra = visita({
      id: 2,
      servicio_id: 101,
      fecha_hora_inicio: "2026-12-19T11:00:00.000",
      fecha_hora_fin: "2026-12-19T13:00:00.000",
    });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [listaParaCerrar(), otra] });
    const r = await encolarEntrada(almacen, { ...cierre, ...proxima }, tecnico, { ahora: AHORA });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.cruces?.length).toBe(1);
    expect(await almacen.listarCola()).toHaveLength(0);
    expect((await almacen.leerInstantanea(10)).visitas.find((v) => v.id === 1)?.estado).toBe(true);
  });
});

describe("desbloquear un solo día de una serie sin conexión", () => {
  const serie = () =>
    visita({
      id: 70,
      servicio_id: null,
      personal: true,
      recurrente: true,
      dia_recurrente: ["2", "4", "6"],
      nombre: "Labor comercial",
      fecha_hora_inicio: "2026-12-22T08:00:00.000",
      fecha_hora_fin: "2027-12-22T17:00:00.000",
    });

  it("parte la serie en el dispositivo y sube cada día con el id correcto", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.guardarSesion({ usuarioAuthId: "user-1", tecnico, guardadoEn: 1 });
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [serie()] });

    const r1 = await encolarEntrada(
      almacen,
      { tipo: "eliminar_evento", visitaId: 70, fecha: "2026-12-29", soloEsteDia: true },
      tecnico,
      { ahora: AHORA },
    );
    expect(r1.ok).toBe(true);
    let snap = await almacen.leerInstantanea(10);
    expect(snap.visitas).toHaveLength(2);
    const posterior = snap.visitas.find((v) => v.id !== 70)!;
    expect(posterior.id).toBeLessThan(0);
    expect(snap.visitas.find((v) => v.id === 70)!.fecha_hora_fin).toBe("2026-12-26T17:00:00.000");
    expect(posterior.fecha_hora_inicio).toBe("2026-12-31T08:00:00.000");

    // Una carga del servidor antes de subir no debe devolver la serie completa.
    const fusion = fusionarAgenda(snap, [serie()], (await almacen.listarCola()).map((i) => i.operacion));
    expect(fusion.visitas.some((v) => v.fecha_hora_fin === "2027-12-22T17:00:00.000" && v.id === 70)).toBe(false);

    // Otro día del tramo posterior, todavía con id local.
    const r2 = await encolarEntrada(
      almacen,
      { tipo: "eliminar_evento", visitaId: posterior.id, fecha: "2027-01-07", soloEsteDia: true },
      tecnico,
      { ahora: AHORA },
    );
    expect(r2.ok).toBe(true);

    const llamadas: string[] = [];
    const t = {
      async eliminarEvento(id: number, fecha?: string | null) {
        llamadas.push(`eliminar:${id}:${fecha ?? ""}`);
        return { ok: true, idRemoto: id === 70 ? 71 : 72 };
      },
    } as unknown as TransporteSync;
    await correrSincronizacion(almacen, t, () => true);
    expect(llamadas).toEqual(["eliminar:70:2026-12-29", "eliminar:71:2027-01-07"]);
    expect(await almacen.listarCola()).toHaveLength(0);
    snap = await almacen.leerInstantanea(10);
    expect(snap.visitas.every((v) => v.id > 0)).toBe(true);
  });

  it("borrar toda la serie sigue borrando la fila", async () => {
    const almacen = crearAlmacenMemoria();
    await almacen.reemplazarInstantanea({ ...instantaneaVacia(10), visitas: [serie()] });
    await encolarEntrada(almacen, { tipo: "eliminar_evento", visitaId: 70 }, tecnico, { ahora: AHORA });
    expect((await almacen.leerInstantanea(10)).visitas).toHaveLength(0);
  });
});

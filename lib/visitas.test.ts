import { describe, expect, it } from "vitest";
import {
  aFechaISO,
  aMarca,
  aTextoBase,
  ahoraBogota,
  diaSemana,
  formatearHora,
  leerFechaISO,
  lunesDeLaSemana,
} from "./fechas";
import {
  conflictosEvento,
  contactoVisita,
  esGarantia,
  planDesbloquearDia,
  eventosDelDia,
  filtrarHistorial,
  horasSeCruzan,
  iniciaPor,
  interpretarProximaVisita,
  interpretarReprogramacion,
  pasoVisita,
  rutaDocumento,
  urlDocumentoValida,
  type Visita,
} from "./visitas";
import {
  validarCedula,
  validarComentario,
  validarCorreo,
  validarNombreEvento,
  validarNombreRecibe,
  validarTelefono,
} from "./validaciones";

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
    fecha_hora_inicio: "2026-12-17T09:00:00",
    fecha_hora_fin: "2026-12-17T11:00:00",
    fecha_hora_inicio_real: null,
    fecha_hora_fin_real: null,
    ocurriendo: false,
    entrega_parcial: false,
    created_at: null,
    consecutivo: "SV-1",
    tipo_de_servicio: "instalacion",
    ubicacion_ciudad: "Medellín",
    ubicacion_direccion: "Calle 1",
    ubicacion_contacto: "Contacto sala",
    ubicacion_telefono: "111",
    ubicacion_nombre: null,
    consumidor_ciudad: "Bogotá",
    consumidor_direccion: "Carrera 2",
    consumidor_descripcion_direccion: null,
    consumidor_contacto: null,
    consumidor_telefono: "222",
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

describe("fechas en hora de Bogotá", () => {
  it("resta 5 horas a la hora real", () => {
    const real = Date.UTC(2026, 11, 17, 13, 30);
    expect(aTextoBase(ahoraBogota(real))).toBe("2026-12-17T08:30:00.000");
  });

  it("lee valores de la base con espacio, T o fracción", () => {
    expect(aMarca("2026-12-17 08:30:00")).toBe(Date.UTC(2026, 11, 17, 8, 30));
    expect(aMarca("2026-12-17T08:30:00.123456")).toBe(Date.UTC(2026, 11, 17, 8, 30));
    expect(aMarca(null)).toBeNull();
    expect(aMarca("Null")).toBeNull();
  });

  it("numera los días como FlutterFlow (lunes = 1)", () => {
    expect(diaSemana(Date.UTC(2026, 11, 14))).toBe("1");
    expect(diaSemana(Date.UTC(2026, 11, 20))).toBe("7");
    expect(aFechaISO(lunesDeLaSemana(Date.UTC(2026, 11, 17, 15)))).toBe("2026-12-14");
  });

  it("valida fechas de la URL", () => {
    expect(leerFechaISO("2026-02-30")).toBeNull();
    expect(leerFechaISO("hoy")).toBeNull();
    expect(leerFechaISO("2026-12-17")).toBe(Date.UTC(2026, 11, 17));
  });

  it("formatea la hora en 24 horas", () => {
    expect(formatearHora(Date.UTC(2026, 11, 17, 7, 5))).toBe("07:05");
  });
});

describe("paso de la visita", () => {
  const ahora = aMarca("2026-12-17T07:30:00")!;

  it("deja iniciar desde 2 horas antes", () => {
    expect(pasoVisita(visita(), { ahora, otraEnCurso: false })).toBe("iniciar");
    expect(
      pasoVisita(visita({ fecha_hora_inicio: "2026-12-17T10:00:00" }), {
        ahora,
        otraEnCurso: false,
      }),
    ).toBe("no_disponible");
  });

  it("no deja iniciar si hay otra visita en curso", () => {
    expect(pasoVisita(visita(), { ahora, otraEnCurso: true })).toBe("no_disponible");
  });

  it("sigue diagnóstico → trabajo → finalizar → terminado", () => {
    const enCurso = visita({ fecha_hora_inicio_real: "2026-12-17T09:05:00", ocurriendo: true });
    const ctx = { ahora, otraEnCurso: false };
    expect(pasoVisita(enCurso, ctx)).toBe("diagnostico");
    const conDiag = { ...enCurso, diagnostico_servicio: "x".repeat(30) };
    expect(pasoVisita(conDiag, ctx)).toBe("trabajo");
    const conTrabajo = { ...conDiag, trabajo_realizado_servicio: "y".repeat(30) };
    expect(pasoVisita(conTrabajo, ctx)).toBe("finalizar");
    expect(
      pasoVisita(
        { ...conTrabajo, ocurriendo: false, estado: false, fecha_hora_fin_real: "2026-12-17T10:00:00" },
        ctx,
      ),
    ).toBe("terminado");
    expect(
      pasoVisita({ ...conTrabajo, ocurriendo: false, estado: false, reagendado: true }, ctx),
    ).toBe("cancelado");
  });
});

describe("agenda", () => {
  it("usa los datos del consumidor solo si tiene contacto", () => {
    expect(contactoVisita(visita()).ciudad).toBe("Medellín");
    expect(contactoVisita(visita({ consumidor_contacto: "Ana" })).ciudad).toBe("Bogotá");
  });

  it("muestra eventos recurrentes en sus días y dentro del rango", () => {
    const recurrente = visita({
      id: 2,
      personal: true,
      recurrente: true,
      dia_recurrente: ["1", "3"],
      fecha_hora_inicio: "2026-12-01T07:00:00",
      fecha_hora_fin: "2026-12-31T08:00:00",
    });
    const miercoles = Date.UTC(2026, 11, 16);
    const jueves = Date.UTC(2026, 11, 17);
    expect(eventosDelDia([recurrente], miercoles)).toHaveLength(1);
    expect(eventosDelDia([recurrente], jueves)).toHaveLength(0);
    expect(eventosDelDia([recurrente], Date.UTC(2027, 0, 4))).toHaveLength(0);
  });

  it("ordena el día por hora", () => {
    const a = visita({ id: 1, fecha_hora_inicio: "2026-12-17T14:00:00" });
    const b = visita({ id: 2, fecha_hora_inicio: "2026-12-17T08:00:00" });
    expect(eventosDelDia([a, b], Date.UTC(2026, 11, 17)).map((v) => v.id)).toEqual([2, 1]);
  });

  it("reconoce las garantías", () => {
    expect(esGarantia("garantia_sin_pedido")).toBe(true);
    expect(esGarantia("instalacion")).toBe(false);
    expect(esGarantia("reparacion_atencion_con_repuesto_kit")).toBe(false);
  });
});

describe("historial", () => {
  it("busca sin tildes y por subsecuencia", () => {
    expect(iniciaPor("bogota", "Bogotá D.C.")).toBe(true);
    expect(iniciaPor("sv1", "SV-1")).toBe(true);
    expect(iniciaPor("cali", "Medellín")).toBe(false);
  });

  it("combina búsqueda y fecha con Y", () => {
    const lista = [
      visita({ id: 1, consecutivo: "A-1", fecha_hora_inicio: "2026-12-17T09:00:00" }),
      visita({ id: 2, consecutivo: "B-2", fecha_hora_inicio: "2026-12-18T09:00:00" }),
    ];
    expect(filtrarHistorial(lista, { busqueda: "A-1", fecha: Date.UTC(2026, 11, 18) })).toEqual([]);
    expect(filtrarHistorial(lista, { busqueda: "", fecha: Date.UTC(2026, 11, 18) }).map((v) => v.id)).toEqual([2]);
    expect(filtrarHistorial(lista, {}).map((v) => v.id)).toEqual([1, 2]);
  });
});

describe("conflictos de eventos personales", () => {
  const existente = visita({
    fecha_hora_inicio: "2026-12-17T09:00:00",
    fecha_hora_fin: "2026-12-17T11:00:00",
  });

  it("compara franjas horarias", () => {
    const h = (t: string) => aMarca(`2026-12-17T${t}`);
    expect(horasSeCruzan(h("10:00:00"), h("12:00:00"), h("09:00:00"), h("11:00:00"))).toBe(true);
    expect(horasSeCruzan(h("11:00:00"), h("12:00:00"), h("09:00:00"), h("11:00:00"))).toBe(false);
    expect(horasSeCruzan(h("08:00:00"), h("12:00:00"), h("09:00:00"), h("11:00:00"))).toBe(true);
  });

  it("evento único: mismo día y hora cruzada", () => {
    const nuevo = {
      recurrente: false,
      inicio: aMarca("2026-12-17T10:30:00")!,
      fin: aMarca("2026-12-17T12:00:00")!,
      dias: [],
    };
    expect(conflictosEvento(nuevo, [existente])).toHaveLength(1);
    expect(
      conflictosEvento(
        { ...nuevo, inicio: aMarca("2026-12-18T10:30:00")!, fin: aMarca("2026-12-18T12:00:00")! },
        [existente],
      ),
    ).toHaveLength(0);
  });

  it("evento recurrente: solo los días elegidos", () => {
    const nuevo = {
      recurrente: true,
      inicio: aMarca("2026-12-14T10:00:00")!,
      fin: aMarca("2026-12-20T10:30:00")!,
      dias: ["4"],
    };
    expect(conflictosEvento(nuevo, [existente])).toHaveLength(1);
    expect(conflictosEvento({ ...nuevo, dias: ["5"] }, [existente])).toHaveLength(0);
  });

  it("recurrente contra recurrente: días y fechas comunes", () => {
    const otro = visita({
      recurrente: true,
      dia_recurrente: ["2"],
      fecha_hora_inicio: "2026-12-01T09:00:00",
      fecha_hora_fin: "2026-12-31T11:00:00",
    });
    const nuevo = {
      recurrente: true,
      inicio: aMarca("2026-12-14T10:00:00")!,
      fin: aMarca("2026-12-20T10:30:00")!,
      dias: ["2", "4"],
    };
    expect(conflictosEvento(nuevo, [otro])).toHaveLength(1);
    expect(conflictosEvento({ ...nuevo, dias: ["4"] }, [otro])).toHaveLength(0);
  });
});

describe("adjuntos", () => {
  it("arma la ruta como FlutterFlow", () => {
    expect(rutaDocumento("SV-1", "foto.JPG", { indice: 0, marcaMicros: 123 })).toBe(
      "SV-1/documentos/123_0.jpg",
    );
    expect(rutaDocumento("SV-1", "clip.mov", { esVideo: true, marcaMicros: 9 })).toBe(
      "SV-1/documentos/9.mp4",
    );
  });

  it("solo acepta URL del bucket y de la carpeta del servicio", () => {
    const base = "https://proyecto.supabase.co";
    const buena = `${base}/storage/v1/object/public/servicios/SV-1/documentos/1_0.jpg`;
    expect(urlDocumentoValida(buena, base, "SV-1")).toBe(true);
    expect(urlDocumentoValida(buena, base, "SV-2")).toBe(false);
    expect(urlDocumentoValida("https://otro.com/x.jpg", base, "SV-1")).toBe(false);
    expect(
      urlDocumentoValida(`${base}/storage/v1/object/public/servicios/SV-1/documentos/../x.jpg`, base, "SV-1"),
    ).toBe(false);
  });
});

describe("validaciones", () => {
  it("comentario de 30 caracteres o más", () => {
    expect(validarComentario("corto")).not.toBeNull();
    expect(validarComentario("x".repeat(30))).toBeNull();
  });

  it("datos de quien recibe", () => {
    expect(validarNombreRecibe("Ana")).not.toBeNull();
    expect(validarNombreRecibe("Ana María Pérez")).toBeNull();
    expect(validarNombreRecibe("Ana María 2")).not.toBeNull();
    expect(validarCedula("12a45")).not.toBeNull();
    expect(validarCedula("1234567")).toBeNull();
    expect(validarCorreo("ana@correo")).not.toBeNull();
    expect(validarCorreo("ana@correo.com")).toBeNull();
    expect(validarTelefono("+573001234567")).toBeNull();
    expect(validarTelefono("300 123")).not.toBeNull();
  });

  it("nombre del evento entre 4 y 30 caracteres", () => {
    expect(validarNombreEvento("abc")).not.toBeNull();
    expect(validarNombreEvento("Clases de inglés")).toBeNull();
    expect(validarNombreEvento("x".repeat(31))).not.toBeNull();
  });
});

describe("firma", () => {
  it("acepta PNG en base64 sin prefijo", async () => {
    const { validarFirma } = await import("./validaciones");
    expect(validarFirma("iVBORw0KGgoAAAANSUhEUg==")).toBeNull();
    expect(validarFirma("data:image/png;base64,iVBORw0KGgo=")).not.toBeNull();
    expect(validarFirma("")).not.toBeNull();
  });
});

describe("próxima visita al cerrar con pendientes", () => {
  const actual = { fecha_hora_inicio: "2026-12-17T08:00:00", fecha_hora_fin: "2026-12-17T10:00:00" };
  const ahora = ahoraBogota(Date.parse("2026-12-17T18:00:00.000Z"));

  it("sin fecha no agenda y el cierre queda como hoy", () => {
    expect(interpretarProximaVisita({ fecha: "" }, actual, ahora)).toEqual({ ok: true, agendada: false });
    expect(interpretarProximaVisita(null, actual, ahora)).toEqual({ ok: true, agendada: false });
  });

  it("reusa las mismas reglas de franja que reprogramar", () => {
    const entrada = {
      motivo: "El sitio no está listo",
      observacion: "Falta el trabajo eléctrico del cliente.",
      fecha: "2026-12-19",
      horaInicio: 10,
      minutoInicio: 0,
      horaFin: 12,
      minutoFin: 0,
    };
    const repro = interpretarReprogramacion(entrada, actual, ahora);
    const proxima = interpretarProximaVisita(entrada, actual, ahora);
    expect(repro.ok).toBe(true);
    expect(proxima.ok).toBe(true);
    if (repro.ok && proxima.ok && proxima.agendada) {
      expect(proxima.inicio).toBe(repro.inicio);
      expect(proxima.fin).toBe(repro.fin);
      expect(proxima.contenido).toContain("Quedaron pendientes. Próxima visita:");
    }
    expect(interpretarProximaVisita({ ...entrada, fecha: "2026-12-16" }, actual, ahora).ok).toBe(false);
    expect(interpretarProximaVisita({ ...entrada, horaFin: 10, minutoFin: 0 }, actual, ahora).ok).toBe(false);
  });
});

describe("desbloquear un solo día de una serie", () => {
  const serie = {
    personal: true,
    recurrente: true,
    dia_recurrente: ["2", "4", "6"],
    fecha_hora_inicio: "2026-12-22T08:00:00",
    fecha_hora_fin: "2027-12-22T17:00:00",
  };
  const comoVisita = (id: number, inicio: string, fin: string) =>
    ({
      ...serie,
      fecha_hora_inicio: inicio,
      fecha_hora_fin: fin,
      id,
      tecnico_id: 1,
      servicio_id: null,
      estado: true,
      nombre: "Labor comercial",
      reagendado: false,
    }) as unknown as import("./visitas").Visita;

  it("parte la serie en dos cuando el día está en medio", () => {
    // 2026-12-29 es martes
    expect(planDesbloquearDia(serie, "2026-12-29")).toEqual({
      tipo: "partir",
      antes: { inicio: "2026-12-22T08:00:00.000", fin: "2026-12-26T17:00:00.000" },
      despues: { inicio: "2026-12-31T08:00:00.000", fin: "2027-12-22T17:00:00.000" },
    });
  });

  it("solo acorta la serie si el día es el primero o el último", () => {
    expect(planDesbloquearDia(serie, "2026-12-22")).toEqual({
      tipo: "acortar",
      tramo: { inicio: "2026-12-24T08:00:00.000", fin: "2027-12-22T17:00:00.000" },
    });
    const corta = { ...serie, fecha_hora_fin: "2026-12-29T17:00:00" };
    expect(planDesbloquearDia(corta, "2026-12-29")).toEqual({
      tipo: "acortar",
      tramo: { inicio: "2026-12-22T08:00:00.000", fin: "2026-12-26T17:00:00.000" },
    });
  });

  it("borra la fila si era la única fecha", () => {
    const una = { ...serie, fecha_hora_inicio: "2026-12-29T08:00:00", fecha_hora_fin: "2026-12-29T17:00:00" };
    expect(planDesbloquearDia(una, "2026-12-29")).toEqual({ tipo: "borrar" });
  });

  it("no toca nada si ese día ya no está en la serie", () => {
    expect(planDesbloquearDia(serie, "2026-12-30")).toEqual({ tipo: "ya_libre" });
  });

  it("los demás martes, jueves y sábados siguen bloqueados y solo ese día queda libre", () => {
    const plan = planDesbloquearDia(serie, "2026-12-29");
    if (plan.tipo !== "partir") throw new Error("se esperaba partir");
    const visitas = [
      comoVisita(1, plan.antes.inicio, plan.antes.fin),
      comoVisita(2, plan.despues.inicio, plan.despues.fin),
    ];
    const bloqueado = (iso: string) => eventosDelDia(visitas, leerFechaISO(iso)!).length > 0;
    expect(bloqueado("2026-12-29")).toBe(false);
    for (const d of ["2026-12-22", "2026-12-24", "2026-12-26", "2026-12-31", "2027-01-02", "2027-06-05", "2027-12-18"]) {
      expect(bloqueado(d), d).toBe(true);
    }
    // Un día que no es de la serie sigue libre
    expect(bloqueado("2027-01-04")).toBe(false);
  });
});

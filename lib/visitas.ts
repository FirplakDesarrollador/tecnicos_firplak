/**
 * Reglas de la agenda del técnico, copiadas de la app de FlutterFlow
 * (components/visit_card, pages/mi_agenda, pages/historial_servicios y las
 * funciones de flutter_flow/custom_functions.dart). Sin red ni base de datos.
 */
import {
  UN_DIA_MS,
  aMarca,
  aTextoBase,
  diaSemana,
  formatearFecha,
  formatearHora,
  inicioDelDia,
  leerFechaISO,
  mismoDia,
} from "./fechas";
import type { DetalleServicioVisita } from "./trabajo-servicio";
import { validarNombreEvento } from "./validaciones";

/** Fila de la vista `query_visita_servicio` (columnas que usa la app). */
export type Visita = {
  id: number;
  tecnico_id: number;
  servicio_id: number | null;
  estado: boolean;
  recurrente: boolean;
  dia_recurrente: string[] | null;
  nombre: string;
  reagendado: boolean;
  personal: boolean;
  fecha_hora_inicio: string | null;
  fecha_hora_fin: string | null;
  fecha_hora_inicio_real: string | null;
  fecha_hora_fin_real: string | null;
  ocurriendo: boolean;
  entrega_parcial: boolean;
  created_at: string | null;
  consecutivo: string | null;
  tipo_de_servicio: string | null;
  ubicacion_ciudad: string | null;
  ubicacion_direccion: string | null;
  ubicacion_contacto: string | null;
  ubicacion_telefono: string | null;
  ubicacion_nombre: string | null;
  consumidor_ciudad: string | null;
  consumidor_direccion: string | null;
  consumidor_descripcion_direccion: string | null;
  consumidor_contacto: string | null;
  consumidor_telefono: string | null;
  diagnostico_servicio: string | null;
  documentos_diagnostico: string[] | null;
  trabajo_realizado_servicio: string | null;
  documentos_trabajo_realizado: string[] | null;
  nombre_persona_recibe: string | null;
  telefono_persona_recibe: string | null;
  cedula_persona_recibe: string | null;
  correo_persona_recibe: string | null;
  /**
   * Trabajo a realizar y observaciones del servicio. No es una columna de la
   * vista: lo agrega el servidor (`conDetalleServicio`) y queda guardado con la
   * visita en IndexedDB para verlo sin internet. `undefined` = no se cargó.
   */
  detalle_servicio?: DetalleServicioVisita;
  /** Asesor comercial que pidió el servicio. */
  asesor_nombre?: string | null;
};

/** Columnas que se piden a la vista (sin la firma, que pesa). */
export const COLUMNAS_VISITA = [
  "id",
  "tecnico_id",
  "servicio_id",
  "estado",
  "recurrente",
  "dia_recurrente",
  "nombre",
  "reagendado",
  "personal",
  "fecha_hora_inicio",
  "fecha_hora_fin",
  "fecha_hora_inicio_real",
  "fecha_hora_fin_real",
  "ocurriendo",
  "entrega_parcial",
  "created_at",
  "consecutivo",
  "tipo_de_servicio",
  "ubicacion_ciudad",
  "ubicacion_direccion",
  "ubicacion_contacto",
  "ubicacion_telefono",
  "ubicacion_nombre",
  "consumidor_ciudad",
  "consumidor_direccion",
  "consumidor_descripcion_direccion",
  "consumidor_contacto",
  "consumidor_telefono",
  "diagnostico_servicio",
  "documentos_diagnostico",
  "trabajo_realizado_servicio",
  "documentos_trabajo_realizado",
  "nombre_persona_recibe",
  "telefono_persona_recibe",
  "cedula_persona_recibe",
  "correo_persona_recibe",
  "asesor_nombre",
].join(",");

export function vacio(valor: string | null | undefined): boolean {
  return valor === null || valor === undefined || valor.trim() === "";
}

/** Siguiente paso de la visita, en el orden de la tarjeta de FlutterFlow. */
export type Paso =
  | "iniciar"
  | "diagnostico"
  | "trabajo"
  | "finalizar"
  | "terminado"
  | "cancelado"
  | "no_disponible";

/** Margen para iniciar antes de la hora agendada (FlutterFlow: ahora + 2 h). */
export const MARGEN_INICIO_MS = 2 * 60 * 60 * 1000;

export function pasoVisita(
  v: Visita,
  contexto: { ahora: number; otraEnCurso: boolean },
): Paso {
  const iniciada = !vacio(v.fecha_hora_inicio_real);
  const conDiagnostico = !vacio(v.diagnostico_servicio);
  const conTrabajo = !vacio(v.trabajo_realizado_servicio);
  const inicio = aMarca(v.fecha_hora_inicio);

  if (
    !iniciada &&
    !contexto.otraEnCurso &&
    inicio !== null &&
    contexto.ahora + MARGEN_INICIO_MS >= inicio
  ) {
    return "iniciar";
  }
  if (iniciada && v.ocurriendo && conDiagnostico && !conTrabajo) return "trabajo";
  if (iniciada && v.ocurriendo && !conDiagnostico) return "diagnostico";
  if (iniciada && v.ocurriendo && conDiagnostico && conTrabajo) return "finalizar";
  if (
    iniciada &&
    !v.ocurriendo &&
    !v.estado &&
    !v.reagendado &&
    !vacio(v.fecha_hora_fin_real)
  ) {
    return "terminado";
  }
  if (iniciada && !v.ocurriendo && !v.estado && v.reagendado) return "cancelado";
  return "no_disponible";
}

/** ¿Hay otra visita propia en curso? (bloquea "Iniciar" en FlutterFlow) */
export function otraVisitaEnCurso(visitas: Visita[], id: number): boolean {
  return visitas.some((v) => v.ocurriendo && v.id !== id);
}

/** Datos de contacto: del consumidor si tiene contacto, si no de la ubicación. */
export function contactoVisita(v: Visita) {
  const delConsumidor = !vacio(v.consumidor_contacto);
  return {
    ciudad: delConsumidor ? v.consumidor_ciudad : v.ubicacion_ciudad,
    direccion: delConsumidor ? v.consumidor_direccion : v.ubicacion_direccion,
    detalleDireccion: delConsumidor ? v.consumidor_descripcion_direccion : null,
    contacto: delConsumidor ? v.consumidor_contacto : v.ubicacion_contacto,
    telefono: delConsumidor ? v.consumidor_telefono : v.ubicacion_telefono,
  };
}

/** `validarFecha`: ¿la fecha está entre inicio y fin, comparando solo días? */
export function fechaEnRango(
  inicio: number | null,
  fin: number | null,
  evaluar: number | null,
): boolean {
  if (inicio === null || fin === null || evaluar === null) return false;
  const d = inicioDelDia(evaluar);
  return d >= inicioDelDia(inicio) && d <= inicioDelDia(fin);
}

/** ¿El evento aparece en este día de la agenda? */
export function ocurreEnDia(v: Visita, dia: number): boolean {
  const inicio = aMarca(v.fecha_hora_inicio);
  if (!v.recurrente) return inicio !== null && mismoDia(inicio, dia);
  return (
    (v.dia_recurrente ?? []).map(String).includes(diaSemana(dia)) &&
    fechaEnRango(inicio, aMarca(v.fecha_hora_fin), dia)
  );
}

/** Eventos de un día, ordenados por hora de inicio. */
export function eventosDelDia(visitas: Visita[], dia: number): Visita[] {
  return visitas
    .filter((v) => ocurreEnDia(v, dia))
    .sort((a, b) => horaDelDia(a.fecha_hora_inicio) - horaDelDia(b.fecha_hora_inicio));
}

function horaDelDia(valor: string | null): number {
  const marca = aMarca(valor);
  return marca === null ? 0 : marca - inicioDelDia(marca);
}

/** Tipos de servicio de garantía (`iniciaPor('garantia', tipo)`). */
export function esGarantia(tipo: string | null | undefined): boolean {
  return iniciaPor("garantia", tipo);
}

/**
 * `iniciaPor` de FlutterFlow: compara sin tildes, mayúsculas ni espacios y
 * acepta que la búsqueda esté contenida o sea una subsecuencia del campo.
 */
export function iniciaPor(
  busqueda: string | null | undefined,
  campo: string | null | undefined,
): boolean {
  if (!busqueda || busqueda.trim() === "") return true;
  if (!campo || campo.trim() === "") return false;
  const normalizar = (t: string) =>
    t
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ /g, "");
  const b = normalizar(busqueda);
  const c = normalizar(campo);
  if (c.includes(b)) return true;
  let i = 0;
  for (const letra of c) {
    if (i < b.length && b[i] === letra) i++;
  }
  return i === b.length;
}

/**
 * Filtros del historial. En FlutterFlow la búsqueda y la fecha se combinan con
 * O (y por eso casi no filtran); aquí se combinan con Y.
 */
export function filtrarHistorial(
  visitas: Visita[],
  filtros: { busqueda?: string | null; fecha?: number | null },
): Visita[] {
  return visitas.filter((v) => {
    const texto = filtros.busqueda?.trim();
    const coincideTexto =
      !texto ||
      iniciaPor(texto, v.consecutivo) ||
      iniciaPor(texto, v.consumidor_ciudad) ||
      iniciaPor(texto, v.ubicacion_ciudad);
    const inicio = aMarca(v.fecha_hora_inicio);
    const coincideFecha =
      filtros.fecha === null ||
      filtros.fecha === undefined ||
      (inicio !== null && mismoDia(inicio, filtros.fecha));
    return coincideTexto && coincideFecha;
  });
}

/* ---------- Eventos personales (bloquear espacios en la agenda) ---------- */

export type NuevoEvento = {
  recurrente: boolean;
  /** Fecha de inicio con la hora de inicio. */
  inicio: number;
  /** Recurrente: fecha final con la hora de fin. No recurrente: fecha de inicio con la hora de fin. */
  fin: number;
  /** Días "1"…"7" (solo recurrente). */
  dias: string[];
};

/** `validaHoras`: ¿se cruzan las franjas horarias, sin mirar la fecha? */
export function horasSeCruzan(
  inicioRango: number | null,
  finRango: number | null,
  horaInicio: number | null,
  horaFin: number | null,
): boolean {
  if (
    inicioRango === null ||
    finRango === null ||
    horaInicio === null ||
    horaFin === null
  ) {
    return false;
  }
  const h = (m: number) => {
    const d = new Date(m);
    return d.getUTCHours() + d.getUTCMinutes() / 60;
  };
  const ir = h(inicioRango);
  const fr = h(finRango);
  const hi = h(horaInicio);
  const hf = h(horaFin);
  return (hi >= ir && hi < fr) || (hf > ir && hf <= fr) || (hi < ir && hf > fr);
}

/** `obtenerFechasEnRango`: de `inicio` a `fin`, día por día. */
function fechasEnRango(inicio: number, fin: number): number[] {
  const fechas: number[] = [];
  for (let f = inicio; f <= fin; f += UN_DIA_MS) fechas.push(f);
  return fechas;
}

/** Visitas abiertas del técnico con las que se cruza el nuevo evento. */
export function conflictosEvento(nuevo: NuevoEvento, existentes: Visita[]): Visita[] {
  return existentes.filter((e) => {
    const eInicio = aMarca(e.fecha_hora_inicio);
    const eFin = aMarca(e.fecha_hora_fin);
    if (!horasSeCruzan(nuevo.inicio, nuevo.fin, eInicio, eFin)) return false;
    const eDias = (e.dia_recurrente ?? []).map(String);

    if (nuevo.recurrente) {
      if (!e.recurrente) {
        return (
          fechaEnRango(nuevo.inicio, nuevo.fin, eInicio) &&
          eInicio !== null &&
          nuevo.dias.includes(diaSemana(eInicio))
        );
      }
      if (eInicio === null || eFin === null) return false;
      const nuevosDias = new Set(
        fechasEnRango(inicioDelDia(nuevo.inicio), inicioDelDia(nuevo.fin)),
      );
      const diasComunes = new Set(
        fechasEnRango(eInicio, eFin)
          .filter((f) => nuevosDias.has(inicioDelDia(f)))
          .map(diaSemana),
      );
      const diasDeAmbos = eDias.filter((d) => nuevo.dias.includes(d));
      return diasDeAmbos.some((d) => diasComunes.has(d));
    }

    if (!e.recurrente) return eInicio !== null && mismoDia(eInicio, nuevo.inicio);
    return (
      eDias.includes(diaSemana(nuevo.inicio)) &&
      fechaEnRango(eInicio, eFin, nuevo.inicio)
    );
  });
}

export const DIAS_SEMANA = [
  { valor: "1", nombre: "Lunes" },
  { valor: "2", nombre: "Martes" },
  { valor: "3", nombre: "Miércoles" },
  { valor: "4", nombre: "Jueves" },
  { valor: "5", nombre: "Viernes" },
  { valor: "6", nombre: "Sábado" },
  { valor: "7", nombre: "Domingo" },
] as const;

export type EntradaEvento = {
  nombre: string;
  recurrente: boolean;
  fechaInicio: string;
  fechaFin: string | null;
  horaInicio: number;
  minutoInicio: number;
  horaFin: number;
  minutoFin: number;
  dias: string[];
};

/** Valida el formulario de un evento personal y devuelve el rango en hora de Bogotá. */
export function interpretarEvento(
  entrada: EntradaEvento,
):
  | { ok: true; nombre: string; recurrente: boolean; dias: string[]; inicio: number; fin: number }
  | { ok: false; error: string } {
  const errorNombre = validarNombreEvento(entrada.nombre ?? "");
  if (errorNombre) return { ok: false, error: errorNombre };

  const fecha1 = leerFechaISO(entrada.fechaInicio);
  if (fecha1 === null) return { ok: false, error: "Elige la fecha de inicio del evento." };
  const horaValida = (h: number) => (HORAS_EVENTO as number[]).includes(h);
  const minutoValido = (m: number) => (MINUTOS_EVENTO as readonly number[]).includes(m);
  if (
    !horaValida(entrada.horaInicio) ||
    !horaValida(entrada.horaFin) ||
    !minutoValido(entrada.minutoInicio) ||
    !minutoValido(entrada.minutoFin)
  ) {
    return { ok: false, error: "Elige horas entre las 5:00 y las 21:30." };
  }
  const minutosDia = (h: number, m: number) => h * 60 + m;
  if (
    minutosDia(entrada.horaFin, entrada.minutoFin) <=
    minutosDia(entrada.horaInicio, entrada.minutoInicio)
  ) {
    return { ok: false, error: "La hora de fin debe ser posterior a la de inicio." };
  }

  const diasValidos: string[] = DIAS_SEMANA.map((d) => d.valor);
  const dias = entrada.recurrente
    ? Array.from(new Set((entrada.dias ?? []).filter((d) => diasValidos.includes(d)))).sort()
    : [];
  let fecha2 = fecha1;
  if (entrada.recurrente) {
    if (dias.length === 0) {
      return {
        ok: false,
        error: "Para un evento recurrente, elige los días de la semana en que se repite.",
      };
    }
    const leida = leerFechaISO(entrada.fechaFin);
    if (leida === null || leida <= fecha1) {
      return { ok: false, error: "La fecha final debe ser posterior a la fecha de inicio." };
    }
    fecha2 = leida;
  }

  const hora = (dia: number, h: number, m: number) => dia + (h * 60 + m) * 60_000;
  return {
    ok: true,
    nombre: entrada.nombre.trim(),
    recurrente: entrada.recurrente,
    dias,
    inicio: hora(fecha1, entrada.horaInicio, entrada.minutoInicio),
    fin: hora(fecha2, entrada.horaFin, entrada.minutoFin),
  };
}

/** Texto de un cruce de agenda, para mostrarlo al técnico. */
export function describirCruce(v: Visita): string {
  const inicio = aMarca(v.fecha_hora_inicio);
  const fin = aMarca(v.fecha_hora_fin);
  const horas =
    inicio !== null && fin !== null ? `${formatearHora(inicio)} a ${formatearHora(fin)}` : "sin hora";
  const fechas =
    inicio === null
      ? ""
      : v.recurrente && fin !== null
        ? `del ${formatearFecha(inicio)} al ${formatearFecha(fin)}`
        : formatearFecha(inicio);
  const nombre = v.personal ? v.nombre : `Visita de servicio${v.nombre ? ` (${v.nombre})` : ""}`;
  return `${nombre}: ${fechas}, ${horas}`;
}

/** Horas de 5 a 21 y minutos 00 o 30, como en FlutterFlow. */
export const HORAS_EVENTO = Array.from({ length: 17 }, (_, i) => i + 5);
export const MINUTOS_EVENTO = [0, 30] as const;

/* ---------- Adjuntos ---------- */

export const BUCKET_SERVICIOS = "servicios";
/** Límite del bucket `servicios` (50 MB por archivo). */
export const TAMANO_MAXIMO_ARCHIVO = 50 * 1024 * 1024;

/**
 * Ruta del archivo en el bucket, como `_getStoragePath` de FlutterFlow:
 * `{consecutivo}/documentos/{marca en µs}[_{índice}].{ext}` (video siempre .mp4).
 */
export function rutaDocumento(
  consecutivo: string,
  nombreOriginal: string,
  opciones: { esVideo?: boolean; indice?: number; marcaMicros: number },
): string {
  const ext = opciones.esVideo ? "mp4" : extensionSegura(nombreOriginal);
  const indice = opciones.indice !== undefined ? `_${opciones.indice}` : "";
  return `${carpetaDocumentos(consecutivo)}/${opciones.marcaMicros}${indice}.${ext}`;
}

/**
 * Storage solo acepta en la clave letras y números ASCII y unos pocos signos.
 * Un consecutivo con "ñ" (p. ej. EstMuñInst91397) hacía fallar la subida con
 * 400 InvalidKey. Se quitan las tildes (ñ → n), igual que las carpetas que ya
 * existen en el bucket (EstMunInst74225), y cualquier otro carácter pasa a "_".
 */
export function segmentoStorage(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_");
}

function extensionSegura(nombreOriginal: string): string {
  const punto = nombreOriginal.lastIndexOf(".");
  if (punto < 0 || punto === nombreOriginal.length - 1) return "bin";
  const ext = segmentoStorage(nombreOriginal.slice(punto + 1).toLowerCase()).replace(/[^a-z0-9]/g, "");
  return ext || "bin";
}

export function carpetaDocumentos(consecutivo: string): string {
  return `${segmentoStorage(consecutivo.replace(/\/+$/, ""))}/documentos`;
}

/** ¿La URL es un archivo público del bucket en la carpeta del servicio? */
export function urlDocumentoValida(
  url: string,
  baseSupabase: string,
  consecutivo: string,
): boolean {
  const prefijo = `${baseSupabase.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET_SERVICIOS}/${carpetaDocumentos(consecutivo)}/`;
  if (!url.startsWith(prefijo)) return false;
  const resto = url.slice(prefijo.length);
  return /^[\w.-]+$/.test(resto) && !resto.includes("..");
}

export type TipoDocumento = "imagen" | "video" | "pdf" | "otro";

export function tipoDocumento(url: string): TipoDocumento {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif", "heic"].includes(ext)) return "imagen";
  if (["mp4", "mov", "webm", "3gp"].includes(ext)) return "video";
  if (ext === "pdf") return "pdf";
  return "otro";
}

/** "garantia_sin_pedido" → "Garantía sin pedido" */
export function nombreTipoServicio(tipo: string | null | undefined): string {
  if (!tipo) return "Sin tipo de servicio";
  const texto = tipo
    .replace(/_/g, " ")
    .replace(/\bgarantia\b/g, "garantía")
    .replace(/\binstalacion\b/g, "instalación")
    .replace(/\breparacion\b/g, "reparación")
    .replace(/\batencion\b/g, "atención")
    .replace(/\breposicion\b/g, "reposición")
    .replace(/\blogistica\b/g, "logística");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/* ---------------- Reprogramar una visita (como "Cancelar visita" de FlutterFlow) ---------------- */

/**
 * Motivos que el técnico elige al reprogramar. FlutterFlow solo pedía el
 * motivo como texto libre (comentario `motivo_cancelacion_visita`); aquí el
 * motivo elegido abre el texto y la observación lo completa.
 */
export const MOTIVOS_REPROGRAMACION = [
  "El cliente pidió cambiar la fecha",
  "El cliente no puede atender",
  "El sitio no está listo",
  "Falta material o repuesto",
  "Cruce con otro servicio",
  "Otro motivo",
] as const;

export const MINIMO_OBSERVACION_REPROGRAMACION = 10;
export const MAXIMO_OBSERVACION_REPROGRAMACION = 500;
/** Duración de la franja: de 1 a 8 horas, como `disponible_card` de FlutterFlow. */
export const DURACION_MINIMA_MS = 60 * 60 * 1000;
export const DURACION_MAXIMA_MS = 8 * 60 * 60 * 1000;

/** Visita de servicio abierta que todavía no se ha iniciado. */
export function puedeReprogramar(v: Visita): boolean {
  return (
    v.id > 0 &&
    !v.personal &&
    v.servicio_id !== null &&
    v.estado &&
    !v.ocurriendo &&
    vacio(v.fecha_hora_inicio_real) &&
    v.nombre !== "Preagendado" &&
    !vacio(v.fecha_hora_inicio)
  );
}

export type EntradaReprogramacion = {
  motivo: string;
  observacion: string;
  fecha: string;
  horaInicio: number;
  minutoInicio: number;
  horaFin: number;
  minutoFin: number;
};

/** Texto del comentario `motivo_cancelacion_visita` que queda en Observaciones. */
export function contenidoReprogramacion(motivo: string, observacion: string, inicio: number, fin: number): string {
  const obs = observacion.trim().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
  return `Visita reprogramada. Motivo: ${motivo}. ${obs}. Nueva fecha acordada con el cliente: ${formatearFecha(inicio)}, de ${formatearHora(inicio)} a ${formatearHora(fin)}.`;
}

export type EntradaFranjaVisita = {
  fecha: string;
  horaInicio: number;
  minutoInicio: number;
  horaFin: number;
  minutoFin: number;
};

/** Valida fecha y horas de una visita nueva (reprogramar o agendar la próxima). */
export function interpretarFranjaVisita(
  entrada: EntradaFranjaVisita,
  visita: Pick<Visita, "fecha_hora_inicio" | "fecha_hora_fin">,
  ahora: number,
): { ok: true; inicio: number; fin: number } | { ok: false; error: string } {
  const dia = leerFechaISO(entrada.fecha);
  if (dia === null) return { ok: false, error: "Elige la nueva fecha de la visita." };
  const horaValida = (h: number) => (HORAS_EVENTO as number[]).includes(h);
  const minutoValido = (m: number) => (MINUTOS_EVENTO as readonly number[]).includes(m);
  if (
    !horaValida(entrada.horaInicio) ||
    !horaValida(entrada.horaFin) ||
    !minutoValido(entrada.minutoInicio) ||
    !minutoValido(entrada.minutoFin)
  ) {
    return { ok: false, error: "Elige la hora de inicio y de fin." };
  }
  const inicio = dia + (entrada.horaInicio * 60 + entrada.minutoInicio) * 60_000;
  const fin = dia + (entrada.horaFin * 60 + entrada.minutoFin) * 60_000;
  if (fin <= inicio) return { ok: false, error: "La hora de fin debe ser después de la hora de inicio." };
  if (fin - inicio < DURACION_MINIMA_MS || fin - inicio > DURACION_MAXIMA_MS) {
    return { ok: false, error: "La visita debe durar entre 1 y 8 horas." };
  }
  if (inicio <= ahora) return { ok: false, error: "La nueva fecha y hora deben ser posteriores a este momento." };
  if (aMarca(visita.fecha_hora_inicio) === inicio && aMarca(visita.fecha_hora_fin) === fin) {
    return { ok: false, error: "Elige una fecha u hora distinta a la que ya tiene la visita." };
  }
  return { ok: true, inicio, fin };
}

/** Valida el formulario de reprogramación y devuelve la nueva franja en hora de Bogotá. */
export function interpretarReprogramacion(
  entrada: EntradaReprogramacion,
  visita: Pick<Visita, "fecha_hora_inicio" | "fecha_hora_fin">,
  ahora: number,
): { ok: true; inicio: number; fin: number; contenido: string } | { ok: false; error: string } {
  const motivo = (entrada.motivo ?? "").trim();
  if (!(MOTIVOS_REPROGRAMACION as readonly string[]).includes(motivo)) {
    return { ok: false, error: "Elige el motivo de la reprogramación." };
  }
  const observacion = (entrada.observacion ?? "").trim();
  if (observacion.length < MINIMO_OBSERVACION_REPROGRAMACION) {
    return {
      ok: false,
      error: `Cuenta qué pasó con el cliente: escribe al menos ${MINIMO_OBSERVACION_REPROGRAMACION} caracteres.`,
    };
  }
  if (observacion.length > MAXIMO_OBSERVACION_REPROGRAMACION) {
    return { ok: false, error: `La observación no puede pasar de ${MAXIMO_OBSERVACION_REPROGRAMACION} caracteres.` };
  }
  const franja = interpretarFranjaVisita(entrada, visita, ahora);
  if (!franja.ok) return franja;
  return {
    ok: true,
    inicio: franja.inicio,
    fin: franja.fin,
    contenido: contenidoReprogramacion(motivo, observacion, franja.inicio, franja.fin),
  };
}

/** Texto del comentario al cerrar con pendientes y dejar agendada la próxima visita. */
export function contenidoProximaVisita(inicio: number, fin: number): string {
  return `Quedaron pendientes. Próxima visita: ${formatearFecha(inicio)}, de ${formatearHora(inicio)} a ${formatearHora(fin)}.`;
}

/**
 * Franja opcional de la próxima visita al cerrar con "Quedaron pendientes".
 * Fecha vacía = no se agenda (el cierre queda como hoy).
 */
export function interpretarProximaVisita(
  entrada: Partial<EntradaFranjaVisita> | null | undefined,
  visita: Pick<Visita, "fecha_hora_inicio" | "fecha_hora_fin">,
  ahora: number,
):
  | { ok: true; agendada: false }
  | { ok: true; agendada: true; inicio: number; fin: number; contenido: string }
  | { ok: false; error: string } {
  const fecha = (entrada?.fecha ?? "").trim();
  if (fecha === "") return { ok: true, agendada: false };
  const franja = interpretarFranjaVisita(
    {
      fecha,
      horaInicio: Number(entrada?.horaInicio),
      minutoInicio: Number(entrada?.minutoInicio),
      horaFin: Number(entrada?.horaFin),
      minutoFin: Number(entrada?.minutoFin),
    },
    visita,
    ahora,
  );
  if (!franja.ok) return franja;
  return {
    ok: true,
    agendada: true,
    inicio: franja.inicio,
    fin: franja.fin,
    contenido: contenidoProximaVisita(franja.inicio, franja.fin),
  };
}

/* ---------- Desbloquear un solo día de un evento recurrente ---------- */

/** Tramo de una serie: fechas y horas como texto de la base. */
export type TramoSerie = { inicio: string; fin: string };

export type PlanDesbloqueoDia =
  /** El evento no es una serie que caiga en ese día: se borra completo, como siempre. */
  | { tipo: "borrar_todo" }
  /** Ese día era la única fecha de la serie: se borra la fila. */
  | { tipo: "borrar" }
  /** Ese día era el primero o el último de la serie: se acorta la fila. */
  | { tipo: "acortar"; tramo: TramoSerie }
  /** Ese día estaba en medio: la fila queda con lo anterior y se crea otra con lo posterior. */
  | { tipo: "partir"; antes: TramoSerie; despues: TramoSerie }
  /** La serie ya no cae en ese día (por ejemplo, un reintento después de aplicarlo). */
  | { tipo: "ya_libre" };

/**
 * Qué hacer con un evento personal recurrente para liberar solo `fechaISO`
 * ("2026-12-29"). No cambia el esquema: parte la serie en dos rangos.
 */
export function planDesbloquearDia(
  evento: Pick<Visita, "personal" | "recurrente" | "dia_recurrente" | "fecha_hora_inicio" | "fecha_hora_fin">,
  fechaISO: string,
): PlanDesbloqueoDia {
  if (!evento.personal || !evento.recurrente) return { tipo: "borrar_todo" };
  const inicio = aMarca(evento.fecha_hora_inicio);
  const fin = aMarca(evento.fecha_hora_fin);
  const dia = leerFechaISO(fechaISO);
  if (inicio === null || fin === null || dia === null) return { tipo: "borrar_todo" };

  const dias = (evento.dia_recurrente ?? []).map(String);
  const ocurrencias = fechasEnRango(inicioDelDia(inicio), inicioDelDia(fin)).filter((f) =>
    dias.includes(diaSemana(f)),
  );
  const objetivo = inicioDelDia(dia);
  if (!ocurrencias.includes(objetivo)) return { tipo: "ya_libre" };

  const antes = ocurrencias.filter((f) => f < objetivo);
  const despues = ocurrencias.filter((f) => f > objetivo);
  const horaInicio = inicio - inicioDelDia(inicio);
  const horaFin = fin - inicioDelDia(fin);
  if (antes.length === 0 && despues.length === 0) return { tipo: "borrar" };
  const tramoAntes = (): TramoSerie => ({
    inicio: aTextoBase(inicio),
    fin: aTextoBase(antes[antes.length - 1] + horaFin),
  });
  const tramoDespues = (): TramoSerie => ({
    inicio: aTextoBase(despues[0] + horaInicio),
    fin: aTextoBase(fin),
  });
  if (despues.length === 0) return { tipo: "acortar", tramo: tramoAntes() };
  if (antes.length === 0) return { tipo: "acortar", tramo: tramoDespues() };
  return { tipo: "partir", antes: tramoAntes(), despues: tramoDespues() };
}

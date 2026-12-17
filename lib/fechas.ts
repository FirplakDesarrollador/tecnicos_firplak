/**
 * Fechas en hora de pared de Bogotá.
 *
 * Las columnas `fecha_hora_*` de `Visitas` y `created_at` de `Comentarios` son
 * `timestamp without time zone` y guardan la hora local de Colombia (así las
 * escribe la app de FlutterFlow). Para operar con ellas sin depender de la
 * zona del servidor ni del navegador, se representan como milisegundos de una
 * fecha "UTC" cuyos componentes son la hora de Bogotá. Colombia no tiene
 * horario de verano, así que el desfase es siempre de 5 horas.
 */

export const ZONA_HORARIA = "America/Bogota";
const DESFASE_BOGOTA_MS = 5 * 60 * 60 * 1000;
export const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** Hora actual de Bogotá como hora de pared. */
export function ahoraBogota(ahoraReal: number = Date.now()): number {
  return ahoraReal - DESFASE_BOGOTA_MS;
}

/**
 * Convierte un valor de la base ("2026-12-17T08:30:00", con espacio o con
 * fracción de segundo) en hora de pared. Ignora cualquier zona que traiga.
 */
export function aMarca(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
    valor.trim(),
  );
  if (!m) return null;
  const [, a, mes, d, h = "0", min = "0", s = "0"] = m;
  return Date.UTC(+a, +mes - 1, +d, +h, +min, +s);
}

/** Hora de pared → texto para la base, sin zona ("2026-12-17T08:30:00.000"). */
export function aTextoBase(marca: number): string {
  return new Date(marca).toISOString().slice(0, 23);
}

/** "2026-12-17" */
export function aFechaISO(marca: number): string {
  return new Date(marca).toISOString().slice(0, 10);
}

/** Inicio del día (00:00) de la marca. */
export function inicioDelDia(marca: number): number {
  return Math.floor(marca / UN_DIA_MS) * UN_DIA_MS;
}

export function sumarDias(marca: number, dias: number): number {
  return marca + dias * UN_DIA_MS;
}

export function mismoDia(a: number, b: number): boolean {
  return inicioDelDia(a) === inicioDelDia(b);
}

/** Día de la semana como en FlutterFlow: "1" = lunes … "7" = domingo. */
export function diaSemana(marca: number): string {
  return String(((new Date(marca).getUTCDay() + 6) % 7) + 1);
}

/** Lunes de la semana de la marca. */
export function lunesDeLaSemana(marca: number): number {
  const dia = inicioDelDia(marca);
  return sumarDias(dia, -(Number(diaSemana(dia)) - 1));
}

/** Lee "2026-12-17" (por ejemplo, de la URL). Devuelve null si no es válida. */
export function leerFechaISO(texto: string | null | undefined): number | null {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const marca = aMarca(texto);
  if (marca === null || aFechaISO(marca) !== texto) return null;
  return marca;
}

// Los formatos usan timeZone "UTC" porque la marca ya es la hora de Bogotá.
const formatoDia = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const formatoFecha = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const formatoDiaCorto = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC",
  weekday: "short",
});

/** "miércoles, 17 de diciembre" */
export function formatearDia(marca: number): string {
  return formatoDia.format(marca);
}

/** "17 dic 2026" */
export function formatearFecha(marca: number): string {
  return formatoFecha.format(marca).replace(/\./g, "");
}

/** "mié" */
export function formatearDiaCorto(marca: number): string {
  return formatoDiaCorto.format(marca).replace(/\./g, "");
}

/** "08:30" (24 horas) */
export function formatearHora(marca: number): string {
  const d = new Date(marca);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "17 dic 2026, 08:30" */
export function formatearFechaHora(marca: number): string {
  return `${formatearFecha(marca)}, ${formatearHora(marca)}`;
}

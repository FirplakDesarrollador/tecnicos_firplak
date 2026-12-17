/**
 * Agenda técnicos (pages/agenda_tecnicos): la agenda de un técnico en 4 días
 * desde el día elegido, con franjas de media hora de 5:00 a 20:00. Lógica pura.
 */
import { aMarca, inicioDelDia, UN_DIA_MS } from "./fechas";
import { eventosDelDia, type Visita } from "./visitas";

export const DIAS_AGENDA_TECNICOS = 4;
/** FlutterFlow no deja consultar más de 22 días hacia atrás. */
export const DIAS_ATRAS_MAXIMO = 22;
export const HORA_INICIO = 5;
export const HORA_FIN = 20;

const MEDIA_HORA = 30 * 60 * 1000;
const HORA = 60 * 60 * 1000;

/** Minutos del día del valor (en hora de Bogotá, como lo guarda la base). */
function horaEnDia(valor: string | null, dia: number): number | null {
  const m = aMarca(valor);
  return m === null ? null : dia + (m - inicioDelDia(m));
}

export type Franja = { inicio: number; fin: number; eventos: Visita[] };

/**
 * Franjas del día: cada evento ocupa sus medias horas; las medias horas
 * libres consecutivas se juntan en una franja "Disponible" (`eventos` vacío).
 */
export function franjasDelDia(visitas: Visita[], dia: number): Franja[] {
  const eventos = eventosDelDia(visitas, dia);
  const franjas: Franja[] = [];
  for (let t = dia + HORA_INICIO * HORA; t < dia + HORA_FIN * HORA; t += MEDIA_HORA) {
    const fin = t + MEDIA_HORA;
    const aqui = eventos.filter((e) => {
      const i = horaEnDia(e.fecha_hora_inicio, dia);
      const f = horaEnDia(e.fecha_hora_fin, dia);
      return i !== null && f !== null && i < fin && f > t;
    });
    const ultima = franjas.at(-1);
    const mismos =
      ultima &&
      ultima.eventos.length === aqui.length &&
      ultima.eventos.every((e, k) => e.id === aqui[k]?.id);
    if (ultima && mismos) ultima.fin = fin;
    else franjas.push({ inicio: t, fin, eventos: aqui });
  }
  return franjas;
}

/** ¿Se puede consultar este día? (no más de 22 días atrás). */
export function diaConsultable(dia: number, hoy: number): boolean {
  return dia >= hoy - DIAS_ATRAS_MAXIMO * UN_DIA_MS;
}

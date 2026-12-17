import { describe, expect, it } from "vitest";
import { franjasDelDia, diaConsultable } from "./agenda-tecnicos";
import { leerFechaISO, UN_DIA_MS } from "./fechas";
import type { Visita } from "./visitas";

const visita = (id: number, inicio: string, fin: string) =>
  ({ id, estado: true, recurrente: false, dia_recurrente: [], fecha_hora_inicio: inicio, fecha_hora_fin: fin }) as unknown as Visita;

describe("agenda técnicos", () => {
  it("junta las franjas libres y ocupadas", () => {
    const dia = leerFechaISO("2026-03-10")!;
    const f = franjasDelDia([visita(1, "2026-03-10T08:00:00", "2026-03-10T10:00:00")], dia);
    expect(f.length).toBe(3);
    expect(f[0].eventos.length).toBe(0);
    expect(f[1].eventos[0].id).toBe(1);
    expect(f[1].fin - f[1].inicio).toBe(2 * 60 * 60 * 1000);
  });
  it("limita la consulta a 22 días atrás", () => {
    const hoy = leerFechaISO("2026-03-30")!;
    expect(diaConsultable(hoy - 22 * UN_DIA_MS, hoy)).toBe(true);
    expect(diaConsultable(hoy - 23 * UN_DIA_MS, hoy)).toBe(false);
  });
});

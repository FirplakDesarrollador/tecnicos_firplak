/**
 * Cómo se presentan los módulos del rol en la navegación: grupos por tema,
 * destinos de la barra inferior y búsqueda en el inicio. No decide permisos:
 * recibe los módulos que `modulosVisibles` ya filtró por rol. Lógica pura.
 */
import type { Modulo } from "./permisos";
import { iniciaPor } from "./visitas";

export type Grupo = { id: string; titulo: string; modulos: readonly string[] };

export const GRUPOS_MODULOS: readonly Grupo[] = [
  {
    id: "servicios",
    titulo: "Servicios",
    modulos: ["solicitar-servicio", "servicios-abiertos", "servicios-cerrados", "aprobaciones", "solicitudes", "quejas"],
  },
  { id: "agenda", titulo: "Agenda y técnicos", modulos: ["mi-agenda", "historial", "agenda-tecnicos"] },
  {
    id: "comercial",
    titulo: "Comercial y exhibiciones",
    modulos: ["exhibiciones", "base-datos", "almacenes", "seguimiento-pedidos"],
  },
  { id: "administracion", titulo: "Administración y apoyo", modulos: ["administracion", "bi", "ayuda"] },
];

const OTROS: Grupo = { id: "otros", titulo: "Otros", modulos: [] };

export type GrupoCon<T> = { id: string; titulo: string; modulos: T[] };

/** Agrupa por tema, respetando el orden del menú dentro de cada grupo. Sin grupos vacíos. */
export function agruparModulos<T extends Pick<Modulo, "id">>(modulos: readonly T[]): GrupoCon<T>[] {
  const grupos = GRUPOS_MODULOS.map((g) => ({ id: g.id, titulo: g.titulo, modulos: modulos.filter((m) => g.modulos.includes(m.id)) }));
  const sueltos = modulos.filter((m) => !GRUPOS_MODULOS.some((g) => g.modulos.includes(m.id)));
  return [...grupos, { id: OTROS.id, titulo: OTROS.titulo, modulos: sueltos }].filter((g) => g.modulos.length > 0);
}

/** La barra inferior tiene como máximo 5 destinos: Inicio + 4 módulos, o Inicio + 3 + "Más". */
export const MAXIMO_DESTINOS_INFERIORES = 5;
export const PRINCIPALES_CON_MAS = 3;

/** ¿Hace falta "Más"? Solo si los módulos no caben junto a Inicio. */
export function necesitaMas(cantidad: number): boolean {
  return cantidad + 1 > MAXIMO_DESTINOS_INFERIORES;
}

/**
 * Los módulos de la barra inferior: los más usados en este dispositivo
 * (`usos`: id → visitas) y, para desempatar o sin uso, el orden del menú.
 */
export function principalesInferiores<T extends Pick<Modulo, "id">>(
  modulos: readonly T[],
  usos: Readonly<Record<string, number>> = {},
): T[] {
  if (!necesitaMas(modulos.length)) return [...modulos];
  return modulos
    .map((m, i) => ({ m, i, u: usos[m.id] ?? 0 }))
    .sort((a, b) => b.u - a.u || a.i - b.i)
    .slice(0, PRINCIPALES_CON_MAS)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.m);
}

/** Con más de 8 módulos el inicio muestra un buscador. */
export const MINIMO_PARA_BUSCADOR = 9;

export function filtrarModulos<T extends Pick<Modulo, "titulo" | "descripcion">>(modulos: readonly T[], q: string): T[] {
  const t = q.trim();
  if (!t) return [...modulos];
  return modulos.filter((m) => iniciaPor(t, m.titulo) || iniciaPor(t, m.descripcion));
}

/** Lee el contador de usos guardado en el dispositivo, tolerando basura. */
export function leerUsos(texto: string | null): Record<string, number> {
  if (!texto) return {};
  try {
    const v: unknown = JSON.parse(texto);
    if (typeof v !== "object" || v === null || Array.isArray(v)) return {};
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>).filter(
        (e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] > 0,
      ),
    );
  } catch {
    return {};
  }
}

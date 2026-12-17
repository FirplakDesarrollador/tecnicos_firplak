/** Estado de conexión que ven el indicador y las pantallas. */

export type FaseSync = "sincronizado" | "pendiente" | "sincronizando" | "error" | "sin_conexion";

export type EstadoSync = {
  enLinea: boolean;
  pendientes: number;
  fase: FaseSync;
  error: string | null;
};

const INICIAL: EstadoSync = {
  enLinea: true,
  pendientes: 0,
  fase: "sincronizado",
  error: null,
};

let estado: EstadoSync = INICIAL;
const oidos = new Set<() => void>();

export function leerEstadoSync(): EstadoSync {
  return estado;
}

export function suscribirSync(fn: () => void): () => void {
  oidos.add(fn);
  return () => oidos.delete(fn);
}

export function fijarEstadoSync(parcial: Partial<EstadoSync>): void {
  estado = { ...estado, ...parcial };
  oidos.forEach((fn) => fn());
}

/** Avisa que la copia local cambió, aunque el estado de red sea el mismo. */
export function notificarDatos(): void {
  oidos.forEach((fn) => fn());
}

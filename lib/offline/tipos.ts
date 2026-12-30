/**
 * Modelo local de la agenda del técnico. No habla con la red: la instantánea
 * es lo que la interfaz muestra y la cola es lo que todavía no está en Supabase.
 */
import type { Visita } from "@/lib/visitas";

export type ClaseArchivo = "imagen" | "video" | "pdf" | "firma";

/** Técnico guardado en el dispositivo (el mismo perfil que devuelve la sesión). */
export type TecnicoLocal = {
  id: number;
  nombre: string;
  rol: string | null;
  correo: string;
  nombres: string;
  apellidos: string;
};

export type SesionLocal = {
  /** `sub` de Supabase Auth. Separa los datos de cada persona en el mismo navegador. */
  usuarioAuthId: string;
  tecnico: TecnicoLocal;
  guardadoEn: number;
};

export type DefectoLocal = { id: number; defecto: string | null; planta: string | null };

export type ReferenciaArchivo = {
  id: string;
  nombre: string;
  tipo: string;
  clase: Exclude<ClaseArchivo, "firma">;
};

export type ArchivoGuardado = {
  id: string;
  nombre: string;
  tipo: string;
  clase: ClaseArchivo;
  blob: Blob;
  creadoEn: number;
};

export type Operacion =
  | { tipo: "iniciar_visita"; visitaId: number; fechaHoraInicioReal: string }
  | {
      tipo: "guardar_comentario";
      visitaId: number;
      tipoComentario: "diagnostico_servicio" | "trabajo_realizado_servicio";
      contenido: string;
      consecutivo: string;
      archivos: ReferenciaArchivo[];
    }
  | { tipo: "agregar_defecto"; visitaId: number; defectoId: number }
  | { tipo: "quitar_defecto"; visitaId: number; defectoId: number }
  | {
      tipo: "finalizar_visita";
      visitaId: number;
      entregaParcial: boolean;
      nombre: string;
      cedula: string;
      correo: string;
      telefono: string;
      firmaArchivoId: string;
      /** Hora de pared de Bogotá. Se fija al encolar para que el reintento no la mueva. */
      fechaHoraFinReal: string;
      /**
       * Próxima visita si al cerrar quedaron pendientes y el técnico eligió fecha.
       * Ausente o null: el cierre queda como hoy, sin visita nueva.
       */
      idLocalNueva?: number | null;
      proximaFecha?: string | null;
      proximaHoraInicio?: number;
      proximaMinutoInicio?: number;
      proximaHoraFin?: number;
      proximaMinutoFin?: number;
      proximaInicio?: string;
      proximaFin?: string;
      /** Texto del comentario motivo_cancelacion_visita. */
      proximaContenido?: string;
    }
  | {
      tipo: "crear_evento";
      clave: string;
      idLocal: number;
      nombre: string;
      recurrente: boolean;
      dias: string[];
      inicio: string;
      fin: string;
    }
  | {
      tipo: "eliminar_evento";
      visitaId: number;
      claveCreacion: string | null;
      /**
       * Día "2026-12-29" que se desbloquea de un evento recurrente. Si falta o es
       * null, se borra el evento completo (toda la serie).
       */
      fecha?: string | null;
      /** Si la serie se parte en dos, id local (negativo) del tramo posterior. */
      idLocalNuevo?: number | null;
    }
  | {
      tipo: "reprogramar_visita";
      visitaId: number;
      /** Id negativo de la visita nueva mientras no exista en Supabase. */
      idLocal: number;
      motivo: string;
      observacion: string;
      /** Texto del comentario motivo_cancelacion_visita. */
      contenido: string;
      fecha: string;
      horaInicio: number;
      minutoInicio: number;
      horaFin: number;
      minutoFin: number;
      inicio: string;
      fin: string;
      /** Hora de pared de Bogotá en que se canceló la visita anterior. */
      fechaHoraCancelacion: string;
    };

/** Lo que ya se logró subir de una operación, para no repetirlo si se corta la red. */
export type Avance = {
  archivosSubidos?: { archivoId: string; url: string }[];
  eventoIdRemoto?: number;
  /** Id en Supabase de la visita nueva de una reprogramación. */
  visitaIdRemota?: number;
};

export type ItemCola = {
  id: string;
  orden: number;
  creadoEn: number;
  intentos: number;
  ultimoError: string | null;
  /** Error que no se arregla reintentando: la cola sigue con las demás visitas. */
  bloqueado?: boolean;
  /** Archivo que el servidor rechazó, para poder quitarlo y enviar el resto. */
  archivoFallido?: string | null;
  avance: Avance;
  operacion: Operacion;
};

/** Copia local de lo que el técnico necesita para trabajar. */
export type Instantanea = {
  tecnicoId: number;
  visitas: Visita[];
  defectosPorVisita: Record<number, number[]>;
  firmas: Record<number, string>;
  clavesEvento: Record<number, string>;
};

export function instantaneaVacia(tecnicoId: number): Instantanea {
  return { tecnicoId, visitas: [], defectosPorVisita: {}, firmas: {}, clavesEvento: {} };
}

export function visitaDeOperacion(op: Operacion): number {
  return op.tipo === "crear_evento" ? op.idLocal : op.visitaId;
}

export function idsArchivos(op: Operacion): string[] {
  if (op.tipo === "guardar_comentario") return op.archivos.map((a) => a.id);
  if (op.tipo === "finalizar_visita") return [op.firmaArchivoId];
  return [];
}

/** URL solo visible en este dispositivo, hasta que el archivo suba a Storage. */
export function urlLocalArchivo(id: string, nombre: string): string {
  const limpio = nombre.replace(/[^\w.-]+/g, "_") || "archivo";
  return `local://${id}/${limpio}`;
}

/**
 * Marca estable para la ruta del bucket. El mismo archivo de la misma
 * operación produce siempre el mismo número, así un reintento pisa el objeto
 * en vez de crear otro.
 */
export function marcaEstable(opId: string, archivoId: string): number {
  let h = 2166136261;
  const texto = `${opId}:${archivoId}`;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) + 1_000_000_000;
}

/**
 * Trabajo a realizar y observaciones de un servicio, como los mostraba la app
 * de FlutterFlow en "Detalles del servicio" (pestañas Información y Observaciones).
 *
 * La descripción de la solicitud no está en una columna de `Servicios`: se
 * guarda como el comentario de tipo `solicitud_servicio` en `Comentarios`
 * (vista `query_comentarios`, que trae el nombre del autor). Los productos y
 * repuestos están en `query_productos_servicio` y `query_repuestos_servicio`.
 *
 * Estos datos viajan dentro de la visita (`Visita.detalle_servicio`) para que
 * queden en la copia de IndexedDB y se vean sin internet.
 */

export type ObservacionServicio = {
  id: number;
  created_at: string | null;
  contenido: string | null;
  documentos: string[] | null;
  tipo: string | null;
  display_name: string | null;
};

export type LineaTrabajo = {
  id: number;
  clase: "Producto" | "Repuesto";
  nombre: string | null;
  sku: string | null;
  cantidad: number | null;
  detalle: string;
};

export type DetalleServicioVisita = {
  /** Comentarios de tipo solicitud_servicio (la descripción de la solicitud), del más antiguo al más nuevo. */
  solicitudes: ObservacionServicio[];
  /** Productos y repuestos del servicio, con cantidad. */
  lineas: LineaTrabajo[];
  /** Todos los comentarios del servicio, del más nuevo al más antiguo. */
  observaciones: ObservacionServicio[];
};

export const NOMBRE_TIPO_OBSERVACION: Record<string, string> = {
  solicitud_servicio: "Solicitud",
  observacion_general: "Observación",
  diagnostico_servicio: "Diagnóstico",
  trabajo_realizado_servicio: "Trabajo realizado",
  comentario_queja: "Queja",
  resolucion_queja: "Resolución de queja",
  motivo_cancelacion_visita: "Cancelación de visita",
};

export function nombreTipoObservacion(tipo: string | null | undefined): string {
  return (tipo && NOMBRE_TIPO_OBSERVACION[tipo]) || "Comentario";
}

/** Quién pidió el servicio: el autor de la solicitud o, si no hay, el asesor comercial. */
export function solicitadoPor(detalle: DetalleServicioVisita | null | undefined, asesor: string | null | undefined): string | null {
  const autor = detalle?.solicitudes.find((s) => s.display_name?.trim())?.display_name?.trim();
  return autor || asesor?.trim() || null;
}


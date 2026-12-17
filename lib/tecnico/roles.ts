/**
 * Roles del enum `rol` de Supabase y lo que cada grupo puede hacer en la app
 * de técnicos. Tomado de las condiciones de la app de FlutterFlow (home_page y
 * visit_card). Ver docs/analisis-modulos-tecnico.md.
 */

/** Pueden entrar a Mi agenda e Historial (siempre con sus propias visitas). */
export const ROLES_CON_AGENDA = [
  "tecnico",
  "tecnico_externo",
  "coordinador_tecnico",
  "asesor_tecnico",
  "promotor_tecnico",
  "promotor_tecnico_comercial",
  "promotor_tecnico_exhibiciones",
  "supervisor_externo",
  "desarrollador",
] as const;

/** Ven los botones Iniciar, Diagnóstico, Desc. trabajo y Finalizar. */
export const ROLES_ACCIONES_VISITA = [
  "tecnico",
  "tecnico_externo",
  "coordinador_tecnico",
  "asesor_tecnico",
  "promotor_tecnico",
  "promotor_tecnico_comercial",
  "promotor_tecnico_exhibiciones",
  "desarrollador",
] as const;

/** Pueden eliminar sus eventos personales. */
export const ROLES_ELIMINAR_EVENTO = [
  "tecnico",
  "tecnico_externo",
  "coordinador_servicio",
  "desarrollador",
] as const;

function incluye(lista: readonly string[], rol: string | null | undefined) {
  return !!rol && lista.includes(rol);
}

export const puedeUsarAgenda = (rol: string | null | undefined) =>
  incluye(ROLES_CON_AGENDA, rol);
export const puedeGestionarVisitas = (rol: string | null | undefined) =>
  incluye(ROLES_ACCIONES_VISITA, rol);
export const puedeEliminarEventos = (rol: string | null | undefined) =>
  incluye(ROLES_ELIMINAR_EVENTO, rol);

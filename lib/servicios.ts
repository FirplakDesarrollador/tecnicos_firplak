/**
 * Reglas de "Servicios abiertos" y del detalle del servicio, copiadas de la
 * app de FlutterFlow (`pages/services_list`, `pages/services_details`,
 * `components/service_card`, `components/commenting_thread`). Lógica pura.
 */
import { rolEn } from "./permisos";
import { iniciaPor } from "./visitas";

/** Fila de la vista `query_servicios` con las columnas que usa la app. */
export type Servicio = {
  id: number;
  created_at: string | null;
  consecutivo: string;
  numero_de_pedido: string | null;
  comercial_id: number | null;
  consumidor_id: number | null;
  estado: boolean | null;
  ubicacion_id: number | null;
  coordinador_id: number | null;
  tipo_de_servicio: string | null;
  canal_de_venta: string | null;
  facturado: boolean | null;
  decision_cliente: string | null;
  aprobacion_director: Aprobacion | null;
  aprobacion_logistica: Aprobacion | null;
  aprobacion_mac: Aprobacion | null;
  aplica_tecnico: boolean | null;
  asesor_mac_id: number | null;
  service_parent_id: number | null;
  orden_de_venta: string | null;
  pedido_digitado: boolean | null;
  fecha_cierre: string | null;
  soportes_pago: string[] | null;
  ubicacion_contacto: string | null;
  ubicacion_telefono: string | null;
  ubicacion_nombre: string | null;
  ubicacion_nit: string | null;
  ubicacion_direccion: string | null;
  ubicacion_ciudad: string | null;
  ubicacion_zona: string | null;
  ubicacion_departamento: string | null;
  coordinador_nombre: string | null;
  cliente_nombre: string | null;
  consumidor_cedula: string | null;
  consumidor_contacto: string | null;
  consumidor_telefono: string | null;
  consumidor_direccion: string | null;
  consumidor_descripcion_direccion: string | null;
  consumidor_ciudad: string | null;
  consumidor_departamento: string | null;
  consumidor_correo: string | null;
  asesor_nombre: string | null;
  tecnico_nombre: string | null;
  tecnico_cedula: string | null;
  visita_fecha_hora_inicio: string | null;
  nombre_cerrado_por: string | null;
  asesor_mac_nombre: string | null;
  estado_visita: string | null;
};

export const COLUMNAS_SERVICIO =
  "id, created_at, consecutivo, numero_de_pedido, comercial_id, consumidor_id, estado, ubicacion_id, coordinador_id, tipo_de_servicio, canal_de_venta, facturado, decision_cliente, aprobacion_director, aprobacion_logistica, aprobacion_mac, aplica_tecnico, asesor_mac_id, service_parent_id, orden_de_venta, pedido_digitado, fecha_cierre, soportes_pago, ubicacion_contacto, ubicacion_telefono, ubicacion_nombre, ubicacion_nit, ubicacion_direccion, ubicacion_ciudad, ubicacion_zona, ubicacion_departamento, coordinador_nombre, cliente_nombre, consumidor_cedula, consumidor_contacto, consumidor_telefono, consumidor_direccion, consumidor_descripcion_direccion, consumidor_ciudad, consumidor_departamento, consumidor_correo, asesor_nombre, tecnico_nombre, tecnico_cedula, visita_fecha_hora_inicio, nombre_cerrado_por, asesor_mac_nombre, estado_visita";

export type EstadoAprobacion = "Pendiente" | "Aprobado" | "Rechazado" | "No_aplica";
export type Aprobacion = {
  estado?: EstadoAprobacion | string;
  fecha?: string;
  usuario?: string;
  observacion?: string;
  documento?: string;
};

/** Valores de `estado_visita` del filtro "Todos los estados". */
export const ESTADOS_VISITA = [
  "Agendado",
  "Sin agendar",
  "Terminado",
  "Con pendientes",
  "Cancelado",
  "Preagendado",
  "En progreso",
] as const;

/** Tipos que cuentan en "Garantías sin asignar" (sin asesor mac). */
export const TIPOS_SIN_ASIGNAR = [
  "garantia_sin_pedido",
  "garantia_con_repuesto_kit",
  "garantia_con_pedido_de_reposicion",
  "quebrados_logistica",
  "error_en_pedido_referencia",
  "atencion_con_pedido_de_reposicion",
];

/** Qué servicios abiertos trae cada rol de la base. */
export type AlcanceServicios = "todos" | "director" | "coordinador" | "comercial";

export function alcanceServicios(rol: string | null | undefined): AlcanceServicios {
  if (rol === "desarrollador" || rol === "mac" || rol === "gerente") return "todos";
  if (rol === "director_comercial") return "director";
  if (rol === "coordinador_servicio" || rol === "coordinador_tecnico") return "coordinador";
  return "comercial";
}

/** ¿Este servicio entra en el alcance del usuario? (lista y detalle). */
export function servicioEnAlcance(
  s: Pick<Servicio, "comercial_id" | "coordinador_id">,
  usuario: { id: number; rol: string | null; colaboradores: number[] },
): boolean {
  switch (alcanceServicios(usuario.rol)) {
    case "todos":
      return true;
    case "director":
      return s.comercial_id === usuario.id || s.coordinador_id === usuario.id;
    case "coordinador":
      return s.coordinador_id === usuario.id;
    case "comercial":
      return s.comercial_id !== null && [usuario.id, ...usuario.colaboradores].includes(s.comercial_id);
  }
}

export type FiltrosServicios = {
  q: string;
  /** Día de creación en Bogotá, AAAA-MM-DD. */
  fecha: string;
  tecnico: string;
  estado: string;
  asesorMac: number | null;
  sinAsignar: boolean;
};

const ROLES_FILTRO_TECNICO = [
  "coordinador_servicio",
  "coordinador_tecnico",
  "desarrollador",
  "gerente",
  "mac",
  "promotor_tecnico_comercial",
  "promotor_tecnico_exhibiciones",
];
const ROLES_FILTRO_MAC = ["coordinador_servicio", "coordinador_tecnico", "desarrollador", "gerente", "mac"];

export const puedeFiltrarTecnico = (rol: string | null) => rolEn(ROLES_FILTRO_TECNICO, rol);
export const puedeFiltrarAsesorMac = (rol: string | null) => rolEn(ROLES_FILTRO_MAC, rol);
export const puedeVerSinAsignar = (rol: string | null) => rol !== "distribuidores";

/** Fecha AAAA-MM-DD en Bogotá de un `timestamptz`. */
export function diaBogota(iso: string | null): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t - 5 * 3600_000).toISOString().slice(0, 10);
}

/** Filtros de la lista (búsqueda en 13 campos, como FlutterFlow, y el resto con Y). */
export function filtrarServicios(lista: Servicio[], f: FiltrosServicios): Servicio[] {
  const q = f.q.trim();
  return lista.filter((s) => {
    const texto =
      !q ||
      [
        s.consecutivo,
        s.asesor_nombre,
        s.ubicacion_nombre,
        s.numero_de_pedido,
        s.ubicacion_ciudad,
        s.tipo_de_servicio,
        s.consumidor_ciudad,
        s.consumidor_cedula,
        s.tecnico_nombre,
        s.tecnico_cedula,
        s.consumidor_departamento,
        s.consumidor_direccion,
      ].some((campo) => iniciaPor(q, campo ?? "Null"));
    return (
      texto &&
      (!f.fecha || diaBogota(s.created_at) === f.fecha) &&
      (!f.tecnico || s.tecnico_nombre === f.tecnico) &&
      (!f.estado || s.estado_visita === f.estado) &&
      (f.asesorMac === null || s.asesor_mac_id === f.asesorMac) &&
      (!f.sinAsignar ||
        (!s.asesor_mac_nombre && TIPOS_SIN_ASIGNAR.includes(s.tipo_de_servicio ?? "")))
    );
  });
}

// ---- Acciones del detalle, por rol (services_details y sus componentes) ----

/** Cambiar el número de pedido: todos menos el técnico. */
export const puedeEditarPedido = (rol: string | null) => !!rol && rol !== "tecnico";

/** Cambiar "aplica técnico" (solo sin visitas activas). */
export const puedeCambiarAplicaTecnico = (rol: string | null) =>
  rolEn(["desarrollador", "mac", "coordinador_servicio", "coordinador_tecnico"], rol);

/** Agendar técnico sin fecha (visita "Preagendado"). */
export const puedeAgendar = (rol: string | null) =>
  rolEn(["desarrollador", "coordinador_servicio", "mac", "coordinador_tecnico"], rol);

/** Cerrar el servicio (abierto y sin visitas activas). */
export const puedeCerrar = (rol: string | null) =>
  rolEn(["desarrollador", "coordinador_servicio", "mac", "gerente", "coordinador_tecnico"], rol);

/** Aprobar o rechazar logística. */
export const puedeAprobarLogistica = (rol: string | null) =>
  rolEn(["desarrollador", "auxiliar_novedades"], rol);

/** Aprobar o rechazar como director comercial. */
export const puedeAprobarDirector = (rol: string | null) =>
  rolEn(["desarrollador", "director_comercial"], rol);

/** Ver y cambiar el cliente final del servicio. */
export const puedeVerClienteFinal = (rol: string | null) =>
  rolEn(["comercial", "coordinador_servicio", "coordinador_tecnico", "desarrollador", "mac"], rol);

/** Asignar asesor mac (tarjeta del servicio). */
export const puedeAsignarMac = (rol: string | null) => rolEn(["desarrollador", "mac"], rol);

/** Borrar el servicio (tarjeta del servicio). */
export const puedeBorrarServicio = (rol: string | null) => rol === "desarrollador";

/** Editar su propio comentario mientras el servicio está abierto. */
export const puedeEditarComentario = (rol: string | null) =>
  rolEn(["coordinador_servicio", "tecnico", "desarrollador", "coordinador_tecnico"], rol);

/** Borrar cualquier comentario. */
export const puedeBorrarComentario = (rol: string | null) => rol === "desarrollador";

/** Usuarios mac que no aparecen como asesor (FlutterFlow los excluye por id). */
export const MAC_EXCLUIDOS_FILTRO = [66, 6];

export const MINIMO_OBSERVACION = 30;

export function textoAprobacion(a: Aprobacion | null): string {
  const e = a?.estado;
  if (!e || e === "No_aplica") return "No aplica";
  return e;
}

/** Módulos desde los que se abre el detalle de un servicio. */
export const MODULOS_DETALLE = ["servicios-abiertos", "servicios-cerrados", "aprobaciones"];

// ---- Buscar servicio cerrado (services_list_close + función `buscar_servicio`) ----

/** Roles que buscan en todos los servicios; el resto solo donde es comercial o coordinador. */
export const ROLES_CERRADOS_TODOS = ["desarrollador", "gerente", "mac", "director_comercial", "ecommerce"];

/** Campos de la búsqueda; los roles con alcance total también buscan por asesor. */
export function camposBusquedaCerrado(rol: string | null): string[] {
  const campos = [
    "consecutivo",
    "numero_de_pedido",
    "ubicacion_nombre",
    "ubicacion_nit",
    "cliente_nombre",
    "consumidor_contacto",
    "consumidor_cedula",
  ];
  return rolEn(ROLES_CERRADOS_TODOS, rol) ? [...campos, "asesor_nombre"] : campos;
}

/** Validación del campo de búsqueda, igual que FlutterFlow. */
export function validarBusquedaCerrado(texto: string): string | null {
  const t = texto.trim();
  if (!t) return "Escribe qué buscar.";
  if (t.length < 6) return "Escribe al menos 6 caracteres.";
  if (!/^[0-9a-zA-Z\s\-_&#.,áéíóúÁÉÍÓÚñÑ]+$/.test(t)) return "Usa solo letras, números y los signos - _ & # . ,";
  return null;
}

/** ¿Un servicio cerrado entra en el alcance de búsqueda del usuario? */
export function cerradoEnAlcance(
  s: Pick<Servicio, "comercial_id" | "coordinador_id">,
  usuario: { id: number; rol: string | null },
): boolean {
  return rolEn(ROLES_CERRADOS_TODOS, usuario.rol) || s.comercial_id === usuario.id || s.coordinador_id === usuario.id;
}

// ---- Aprobaciones (pages/aprobaciones) ----

export const TIPOS_APROBACION = [
  { id: "director", texto: "Director comercial", columna: "aprobacion_director" },
  { id: "mac", texto: "Servicio al cliente", columna: "aprobacion_mac" },
  { id: "logistica", texto: "Logística", columna: "aprobacion_logistica" },
] as const;
export type TipoAprobacion = (typeof TIPOS_APROBACION)[number]["id"];

export const ESTADOS_PESTANA = ["Pendiente", "Aprobado", "Rechazado"] as const;
export type EstadoPestana = (typeof ESTADOS_PESTANA)[number];

/** Tipo de aprobación con que abre la pantalla, según el rol. */
export function tipoAprobacionInicial(rol: string | null): TipoAprobacion | null {
  if (rol === "director_comercial") return "director";
  if (rol === "mac") return "mac";
  if (rol === "auxiliar_novedades") return "logistica";
  return null;
}

/** Filtros de estado del servicio, fechas y asesor mac: solo para mac. */
export const filtrosAvanzadosAprobacion = (rol: string | null) => rol === "mac";

/** El director comercial solo ve servicios abiertos en Aprobaciones. */
export const soloAbiertosEnAprobaciones = (rol: string | null) => rol === "director_comercial";

export type FiltrosAprobacion = {
  q: string;
  estadoServicio: "" | "Abiertos" | "Cerrados";
  desde: string;
  hasta: string;
  asesorMac: number | null;
};

/** Filtros que FlutterFlow aplica en el navegador sobre la lista. */
export function filtrarAprobaciones(lista: Servicio[], f: FiltrosAprobacion): Servicio[] {
  return lista.filter((s) => {
    const dia = diaBogota(s.created_at);
    return (
      (!f.q.trim() || iniciaPor(f.q.trim(), s.consecutivo)) &&
      (f.estadoServicio !== "Abiertos" || s.estado === true) &&
      (f.estadoServicio !== "Cerrados" || s.estado === false) &&
      (!f.desde || !f.hasta || (dia !== null && dia >= f.desde && dia <= f.hasta)) &&
      (f.asesorMac === null || s.asesor_mac_id === f.asesorMac)
    );
  });
}

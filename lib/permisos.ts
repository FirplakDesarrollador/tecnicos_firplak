/**
 * Módulos de la app y roles que ven cada uno. Copiado de las condiciones del
 * menú de la app de FlutterFlow (`pages/home_page/home_page_widget.dart`), en
 * el mismo orden. El rol sale de `Usuarios.rol` (enum `rol`) del usuario cuyo
 * `user_id` es el de la sesión. Ver docs/analisis-modulos-tecnico.md.
 *
 * Lógica pura: sin red ni base de datos, para probarla con Vitest.
 */

/** Valores del enum `rol` de Supabase. */
export const ROLES = [
  "desarrollador",
  "gerente",
  "mac",
  "comercial",
  "coordinador_servicio",
  "coordinador_comercial",
  "tecnico",
  "director_comercial",
  "auxiliar_pedidos",
  "auxiliar_novedades",
  "visitante",
  "administrador_canal",
  "ecommerce",
  "coordinador_tecnico",
  "promotor",
  "asesor_tecnico",
  "calidad",
  "promotor_tecnico",
  "promotor_tecnico_comercial",
  "promotor_tecnico_exhibiciones",
  "supervisor_externo",
  "tecnico_externo",
  "distribuidores",
] as const;

export type Rol = (typeof ROLES)[number];

export type IconoModulo =
  | "solicitar"
  | "abiertos"
  | "cerrados"
  | "aprobaciones"
  | "agenda"
  | "administracion"
  | "historial"
  | "ayuda"
  | "exhibiciones"
  | "base-datos"
  | "almacenes"
  | "agenda-tecnicos"
  | "bi"
  | "solicitudes"
  | "quejas"
  | "pedidos";

export type Modulo = {
  id: string;
  titulo: string;
  /** Nombre corto para la barra inferior del celular. */
  corto: string;
  descripcion: string;
  ruta: string;
  icono: IconoModulo;
  roles: readonly Rol[];
  /** En FlutterFlow solo se muestra en pantallas de escritorio. */
  soloEscritorio?: boolean;
  /**
   * Fuera del menú. "nunca": se llega por otro camino (Solicitudes, desde el
   * logo en FlutterFlow). "oculto": en FlutterFlow la tarjeta está detrás de
   * `if (false)`; aparece solo si `MOSTRAR_MODULOS_OCULTOS` es true.
   */
  menu?: "nunca" | "oculto";
};

/** Cambia a true para mostrar Quejas y Seguimiento pedidos en el menú. */
export const MOSTRAR_MODULOS_OCULTOS = false;

export const MODULOS: readonly Modulo[] = [
  {
    id: "solicitar-servicio",
    titulo: "Solicitar servicio",
    corto: "Solicitar",
    descripcion: "Registra una solicitud de servicio con el cliente, los productos y los repuestos.",
    ruta: "/solicitar-servicio",
    icono: "solicitar",
    roles: [
      "desarrollador",
      "mac",
      "ecommerce",
      "coordinador_servicio",
      "director_comercial",
      "comercial",
      "calidad",
      "promotor_tecnico_comercial",
      "coordinador_tecnico",
      "distribuidores",
    ],
  },
  {
    id: "servicios-abiertos",
    titulo: "Servicios abiertos",
    corto: "Abiertos",
    descripcion: "Servicios en curso por estado, técnico y fecha, con su detalle y sus visitas.",
    ruta: "/servicios",
    icono: "abiertos",
    roles: [
      "desarrollador",
      "gerente",
      "mac",
      "ecommerce",
      "coordinador_servicio",
      "director_comercial",
      "comercial",
      "calidad",
      "coordinador_tecnico",
      "auxiliar_pedidos",
      "distribuidores",
    ],
  },
  {
    id: "servicios-cerrados",
    titulo: "Buscar servicio cerrado",
    corto: "Cerrados",
    descripcion: "Busca un servicio terminado por consecutivo, cliente o pedido.",
    ruta: "/servicios-cerrados",
    icono: "cerrados",
    roles: [
      "desarrollador",
      "gerente",
      "mac",
      "ecommerce",
      "coordinador_servicio",
      "director_comercial",
      "comercial",
      "calidad",
      "coordinador_tecnico",
      "distribuidores",
    ],
  },
  {
    id: "aprobaciones",
    titulo: "Aprobaciones",
    corto: "Aprobar",
    descripcion: "Servicios que esperan tu aprobación para seguir su curso.",
    ruta: "/aprobaciones",
    icono: "aprobaciones",
    roles: [
      "desarrollador",
      "mac",
      "coordinador_servicio",
      "director_comercial",
      "coordinador_tecnico",
      "auxiliar_novedades",
      "auxiliar_pedidos",
    ],
  },
  {
    id: "mi-agenda",
    titulo: "Mi agenda",
    corto: "Mi agenda",
    descripcion:
      "Tus visitas de la semana: inicia el servicio, registra el diagnóstico y el trabajo, y cierra con la firma del cliente.",
    ruta: "/mi-agenda",
    icono: "agenda",
    roles: [
      "tecnico",
      "coordinador_tecnico",
      "asesor_tecnico",
      "promotor_tecnico",
      "promotor_tecnico_exhibiciones",
      "promotor_tecnico_comercial",
      "tecnico_externo",
      "supervisor_externo",
      // En FlutterFlow entra por una excepción de correo de desarrollo.
      "desarrollador",
    ],
  },
  {
    id: "administracion",
    titulo: "Administración",
    corto: "Admin",
    descripcion: "Usuarios de la aplicación, su rol y sus datos.",
    ruta: "/administracion",
    icono: "administracion",
    roles: ["desarrollador"],
  },
  {
    id: "historial",
    titulo: "Historial de servicios",
    corto: "Historial",
    descripcion: "Servicios pendientes y terminados por fecha, consecutivo o ciudad.",
    ruta: "/historial",
    icono: "historial",
    roles: [
      "tecnico",
      "coordinador_tecnico",
      "asesor_tecnico",
      "promotor_tecnico",
      "promotor_tecnico_exhibiciones",
      "promotor_tecnico_comercial",
      "tecnico_externo",
      "supervisor_externo",
      "coordinador_servicio",
      "mac",
      "desarrollador",
    ],
  },
  {
    id: "ayuda",
    titulo: "Ayuda",
    corto: "Ayuda",
    descripcion: "Guías y videos para usar la aplicación.",
    ruta: "/ayuda",
    icono: "ayuda",
    roles: [
      "desarrollador",
      "gerente",
      "mac",
      "coordinador_servicio",
      "coordinador_tecnico",
      "asesor_tecnico",
      "promotor_tecnico",
      "promotor_tecnico_comercial",
      "promotor_tecnico_exhibiciones",
    ],
  },
  {
    id: "exhibiciones",
    titulo: "Exhibiciones",
    corto: "Exhibiciones",
    descripcion: "Salas y obras con productos exhibidos, por ciudad y asesor.",
    ruta: "/exhibiciones",
    icono: "exhibiciones",
    roles: [
      "desarrollador",
      "gerente",
      "mac",
      "coordinador_servicio",
      "coordinador_tecnico",
      "coordinador_comercial",
      "director_comercial",
      "comercial",
      "asesor_tecnico",
      "promotor_tecnico_comercial",
      "promotor_tecnico_exhibiciones",
    ],
  },
  {
    id: "base-datos",
    titulo: "Base de datos",
    corto: "Base de datos",
    descripcion: "Clientes, salas y consumidores finales registrados.",
    ruta: "/base-datos",
    icono: "base-datos",
    roles: ["desarrollador", "mac", "coordinador_comercial"],
    soloEscritorio: true,
  },
  {
    id: "almacenes",
    titulo: "Inventario almacenes",
    corto: "Almacenes",
    descripcion: "Inventario y movimientos de los almacenes que atiendes.",
    ruta: "/almacenes",
    icono: "almacenes",
    roles: [
      "desarrollador",
      "gerente",
      "coordinador_comercial",
      "promotor",
      "promotor_tecnico",
      "promotor_tecnico_comercial",
      "promotor_tecnico_exhibiciones",
    ],
  },
  {
    id: "agenda-tecnicos",
    titulo: "Agenda técnicos",
    corto: "Técnicos",
    descripcion: "Agenda de cada técnico por semana para coordinar las visitas.",
    ruta: "/agenda-tecnicos",
    icono: "agenda-tecnicos",
    roles: ["desarrollador", "mac", "coordinador_servicio", "coordinador_tecnico"],
  },
  {
    id: "bi",
    titulo: "Informe BI",
    corto: "BI",
    descripcion: "Tablero de indicadores de servicio.",
    ruta: "/informe-bi",
    icono: "bi",
    roles: ["desarrollador", "gerente", "mac", "coordinador_servicio", "coordinador_tecnico"],
  },
  {
    id: "solicitudes",
    titulo: "Solicitudes de clientes",
    corto: "Solicitudes",
    descripcion: "Solicitudes que llegan de los clientes para convertirlas en servicios.",
    ruta: "/solicitudes",
    icono: "solicitudes",
    // En FlutterFlow las abre el logo sin condición de rol; aquí, quien puede crear servicios.
    roles: [
      "desarrollador",
      "mac",
      "ecommerce",
      "coordinador_servicio",
      "director_comercial",
      "comercial",
      "calidad",
      "promotor_tecnico_comercial",
      "coordinador_tecnico",
    ],
    menu: "nunca",
  },
  {
    id: "quejas",
    titulo: "Quejas",
    corto: "Quejas",
    descripcion: "Quejas y reclamos radicados con sus productos.",
    ruta: "/quejas",
    icono: "quejas",
    roles: ["desarrollador", "mac", "coordinador_servicio"],
    menu: "oculto",
  },
  {
    id: "seguimiento-pedidos",
    titulo: "Seguimiento pedidos",
    corto: "Pedidos",
    descripcion: "Órdenes de venta pendientes, entregas y facturación.",
    ruta: "/seguimiento-pedidos",
    icono: "pedidos",
    roles: ["desarrollador", "mac", "auxiliar_pedidos"],
    menu: "oculto",
  },
];

export function esRolConocido(rol: string | null | undefined): rol is Rol {
  return !!rol && (ROLES as readonly string[]).includes(rol);
}

/** Módulos que ve un rol, en el orden del menú. Sin rol conocido: ninguno. */
export function modulosDelRol(rol: string | null | undefined): Modulo[] {
  if (!esRolConocido(rol)) return [];
  return MODULOS.filter((m) => m.roles.includes(rol));
}

export function moduloPorId(id: string): Modulo | undefined {
  return MODULOS.find((m) => m.id === id);
}

/** El módulo al que pertenece una ruta (también sus subrutas). */
export function moduloDeRuta(pathname: string): Modulo | undefined {
  return MODULOS.find((m) => pathname === m.ruta || pathname.startsWith(`${m.ruta}/`));
}

export function puedeVerModulo(rol: string | null | undefined, id: string): boolean {
  const modulo = moduloPorId(id);
  return !!modulo && esRolConocido(rol) && modulo.roles.includes(rol);
}

/** ¿Puede este rol abrir esta ruta? Las rutas que no son de un módulo quedan libres. */
export function puedeAbrirRuta(rol: string | null | undefined, pathname: string): boolean {
  const modulo = moduloDeRuta(pathname);
  return !modulo || puedeVerModulo(rol, modulo.id);
}

/** Módulos ya construidos en la app Next.js. Los demás no se muestran aún. */
export const MODULOS_CONSTRUIDOS: readonly string[] = ["solicitar-servicio", "servicios-abiertos", "servicios-cerrados", "aprobaciones", "mi-agenda", "administracion", "ayuda", "historial", "exhibiciones", "base-datos", "almacenes", "agenda-tecnicos", "bi", "solicitudes", "quejas", "seguimiento-pedidos"];

/** Módulos del rol que se muestran en el menú (solo los construidos). */
export function modulosVisibles(rol: string | null | undefined): Modulo[] {
  return modulosDelRol(rol).filter(
    (m) => MODULOS_CONSTRUIDOS.includes(m.id) && (!m.menu || (m.menu === "oculto" && MOSTRAR_MODULOS_OCULTOS)),
  );
}

/** Destinos de la barra inferior: Inicio y los primeros tres módulos del rol. */
export function destinosInferiores(rol: string | null | undefined): Modulo[] {
  return modulosVisibles(rol)
    .filter((m) => !m.soloEscritorio)
    .slice(0, 3);
}

/** ¿El rol está en la lista? Para acciones dentro de un módulo. */
export function rolEn(lista: readonly string[], rol: string | null | undefined): boolean {
  return !!rol && lista.includes(rol);
}

/** Roles que aparecen en el selector de técnico del historial (FlutterFlow). */
export const ROLES_TECNICOS: readonly Rol[] = [
  "tecnico",
  "coordinador_tecnico",
  "asesor_tecnico",
  "promotor_tecnico",
  "promotor_tecnico_exhibiciones",
  "promotor_tecnico_comercial",
  "tecnico_externo",
];

/**
 * De quién puede ver el historial cada rol: el técnico y el técnico externo
 * solo el suyo; el supervisor externo, el de los técnicos externos; el resto,
 * el de cualquier técnico.
 */
export function alcanceHistorial(rol: string | null | undefined): "propio" | "externos" | "todos" {
  if (rol === "tecnico" || rol === "tecnico_externo") return "propio";
  if (rol === "supervisor_externo") return "externos";
  return "todos";
}

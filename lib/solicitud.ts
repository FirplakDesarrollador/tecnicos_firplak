/**
 * Reglas de "Solicitar servicio", copiadas de la app de FlutterFlow
 * (`pages/solicitar_servicio`). Lógica pura, sin red ni base de datos.
 */
import { iniciaPor, nombreTipoServicio } from "./visitas";

/** Opciones del desplegable "Tipo de servicio" (enum `service_type`), en el orden de FlutterFlow. */
export const TIPOS_SERVICIO = [
  "mantenimiento",
  "mantenimiento_con_kit",
  "instalacion",
  "visita_instalacion",
  "entrega",
  "garantia_sin_pedido",
  "garantia_con_repuesto_kit",
  "reparacion_atencion",
  "reparacion_atencion_con_repuesto_kit",
  "error_en_pedido_referencia",
  "quebrados_logistica",
  "garantia_con_pedido_de_reposicion",
  "atencion_con_pedido_de_reposicion",
  "reparacion_y_mantenimiento_(facturado)",
] as const;
export type TipoServicio = (typeof TIPOS_SERVICIO)[number];

/** Opciones de "Canal de venta" (enum `channel`). FlutterFlow no ofrece `canal_propio_mac`. */
export const CANALES_VENTA = [
  { valor: "canal_ditribuidor", texto: "Distribuidor" },
  { valor: "canal_exportador", texto: "Exportador" },
  { valor: "canal_constructor", texto: "Constructor" },
  { valor: "canal_propio_firplakhome", texto: "Firplak Home" },
  { valor: "canal_propio_ecommerce", texto: "E-commerce" },
] as const;
export type CanalVenta = (typeof CANALES_VENTA)[number]["valor"];

/** Decisión del cliente (enum `client_choice`). */
export const DECISIONES_CLIENTE = ["Acepta Reposicion", "Quiere Nota Credito y Dinero"] as const;
export const DECISION_NO_APLICA = "No aplica";

/** Grupos de producto (enum `product_group`), sin el valor `NULL`. */
export const GRUPOS_PRODUCTO = [
  "BANERA",
  "BANO",
  "COCINAS",
  "EXHIBIDOR",
  "GRIFERIA",
  "HIDROEMP",
  "HIDROPOR",
  "MPDIRECT",
  "PLOMERIA",
  "REPUESTO",
  "ROPAS",
  "SERVICIOS",
  "ZOCALOS",
  "QUARTZSTONE",
  "WELLNESS",
] as const;

/** En E-commerce FlutterFlow usa siempre esta ubicación (`ubicacion_id = 2126`). */
export const UBICACION_ECOMMERCE = 2126;

/**
 * Usuarios mac a los que FlutterFlow NO pone como asesor mac del servicio
 * (ids 26, 6 y 66 escritos en el código). Ver el análisis, sección 9.
 */
export const MAC_SIN_ASESORIA = [26, 6, 66];

export const MINIMO_OBSERVACIONES = 30;

export const textoTipoServicio = (tipo: string) => nombreTipoServicio(tipo);

export const esTipoServicio = (v: string): v is TipoServicio =>
  (TIPOS_SERVICIO as readonly string[]).includes(v);
export const esCanalVenta = (v: string): v is CanalVenta =>
  CANALES_VENTA.some((c) => c.valor === v);

/** "¿Es un servicio facturado?" solo aparece para entregas, mantenimientos, instalaciones y visitas. */
export function permiteFacturado(tipo: string | null): boolean {
  if (!tipo) return false;
  return ["entrega", "mantenimiento", "instalacion", "visita"].some((t) => iniciaPor(t, tipo));
}

/** El tipo facturado de reparación y mantenimiento siempre es facturado. */
export function esFacturadoForzado(tipo: string | null): boolean {
  return tipo === "reparacion_y_mantenimiento_(facturado)";
}

/** "Decisión del cliente" solo para reposiciones, quebrados y errores de pedido. */
export function requiereDecisionCliente(tipo: string | null): boolean {
  return (
    tipo === "error_en_pedido_referencia" ||
    tipo === "garantia_con_pedido_de_reposicion" ||
    tipo === "quebrados_logistica" ||
    tipo === "atencion_con_pedido_de_reposicion"
  );
}

/** Con kit o repuesto hay que elegir al menos un repuesto. */
export function requiereRepuestos(tipo: string | null): boolean {
  return !!tipo && (iniciaPor("kit", tipo) || iniciaPor("repuesto", tipo));
}

/** E-commerce o "aplica cliente final" exigen el cliente final. */
export function requiereClienteFinal(canal: string | null, aplicaClienteFinal: boolean): boolean {
  return aplicaClienteFinal || canal === "canal_propio_ecommerce";
}

/**
 * Consecutivo como lo arma FlutterFlow: tres letras del nombre, tres del
 * apellido, las cuatro primeras del tipo con mayúscula inicial y el número de
 * `nuevo_consecutivo`. Con "F" delante si es facturado.
 */
export function armarConsecutivo(d: {
  nombres: string;
  apellidos: string;
  tipo: string;
  numero: number;
  facturado: boolean;
}): string {
  const tres = (t: string) => t.slice(0, 3);
  const tipo = d.tipo.slice(0, 4);
  const tipoMayuscula = tipo ? tipo[0].toUpperCase() + tipo.slice(1) : "";
  return `${d.facturado ? "F" : ""}${tres(d.nombres)}${tres(d.apellidos)}${tipoMayuscula}${d.numero}`;
}

type Aprobacion = { estado: "Pendiente" | "No_aplica" };

/** Aprobaciones iniciales y si aplica técnico, según el tipo (como FlutterFlow). */
export function aprobacionesIniciales(tipo: string, facturado: boolean) {
  const pendiente: Aprobacion = { estado: "Pendiente" };
  const noAplica: Aprobacion = { estado: "No_aplica" };
  const director =
    ["visita", "atencion", "instalacion"].some((t) => iniciaPor(t, tipo)) &&
    !facturado;
  const logistica = ["quebrados", "error", "logistica", "reposicion"].some((t) => iniciaPor(t, tipo));
  const mac = iniciaPor("garantia", tipo);
  return {
    aprobacion_director: director ? pendiente : noAplica,
    aprobacion_logistica: logistica ? pendiente : noAplica,
    aprobacion_mac: mac ? pendiente : noAplica,
    aplica_tecnico: !logistica,
  };
}

/** Asesor mac del servicio: el usuario mac que lo crea, salvo los excluidos. */
export function asesorMac(usuario: { id: number; rol: string | null }): number | null {
  return usuario.rol === "mac" && !MAC_SIN_ASESORIA.includes(usuario.id) ? usuario.id : null;
}

export type DatosLugar = {
  id: number;
  direccion: string | null;
  contacto: string | null;
  telefono: string | null;
  coordinadorId: number | null;
};

export type DatosClienteFinal = {
  id: number;
  direccion: string | null;
  contacto: string | null;
  telefono: string | null;
  coordinadorId: number | null;
};

export type BorradorSolicitud = {
  tipo: string | null;
  canal: string | null;
  numeroPedido: string;
  facturado: boolean;
  decisionCliente: string | null;
  aplicaClienteFinal: boolean;
  lugar: DatosLugar | null;
  clienteFinal: DatosClienteFinal | null;
  productos: { id: number; cantidad: number }[];
  repuestos: { id: number; cantidad: number }[];
  observaciones: string;
};

const lleno = (t: string | null | undefined) => !!t && t.trim() !== "";

/** Errores del formulario, con los mismos requisitos que FlutterFlow. */
export function validarSolicitud(b: BorradorSolicitud): string[] {
  const errores: string[] = [];
  if (!b.tipo || !esTipoServicio(b.tipo)) errores.push("Elige el tipo de servicio.");
  if (!b.canal || !esCanalVenta(b.canal)) errores.push("Elige el canal de venta.");
  if (b.observaciones.trim().length < MINIMO_OBSERVACIONES)
    errores.push(`Escribe observaciones de al menos ${MINIMO_OBSERVACIONES} caracteres.`);
  if (b.productos.length === 0) errores.push("Agrega al menos un producto.");
  if (b.productos.some((p) => !Number.isInteger(p.cantidad) || p.cantidad < 1))
    errores.push("Cada producto necesita una cantidad de 1 o más.");
  if (b.canal !== "canal_propio_ecommerce") {
    if (!b.lugar) errores.push("Elige el cliente o la sala.");
    else if (!lleno(b.lugar.direccion) || !lleno(b.lugar.contacto) || !lleno(b.lugar.telefono))
      errores.push("A la sala elegida le falta dirección, contacto o teléfono.");
  }
  if (requiereClienteFinal(b.canal, b.aplicaClienteFinal)) {
    const c = b.clienteFinal;
    if (!c) errores.push("Elige o crea el cliente final.");
    else if (!lleno(c.direccion) || !lleno(c.telefono) || !lleno(c.contacto))
      errores.push("Al cliente final le falta dirección, teléfono o nombre.");
  }
  if (requiereRepuestos(b.tipo) && b.repuestos.length === 0)
    errores.push("Este tipo de servicio necesita al menos un repuesto.");
  if (requiereDecisionCliente(b.tipo) && b.decisionCliente !== null &&
      !(DECISIONES_CLIENTE as readonly string[]).includes(b.decisionCliente))
    errores.push("La decisión del cliente no es válida.");
  return errores;
}

/** Validaciones de "Crear cliente final" (componente crear_cliente_final). */
export function validarClienteFinal(c: {
  cedula: string;
  nombre: string;
  direccion: string;
  telefono: string;
  correo: string;
  ciudadId: number | null;
}): Partial<Record<"cedula" | "nombre" | "direccion" | "telefono" | "correo" | "ciudad", string>> {
  const e: Partial<Record<"cedula" | "nombre" | "direccion" | "telefono" | "correo" | "ciudad", string>> = {};
  const cedula = c.cedula.trim();
  if (!cedula) e.cedula = "Escribe la cédula.";
  else if (!/^[0-9]+$/.test(cedula)) e.cedula = "La cédula solo lleva números.";
  else if (cedula.length < 5 || cedula.length > 12) e.cedula = "La cédula lleva de 5 a 12 números.";
  const nombre = c.nombre.trim();
  if (!nombre) e.nombre = "Escribe el nombre.";
  else if (nombre.length < 5) e.nombre = "El nombre es muy corto.";
  else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombre)) e.nombre = "El nombre solo lleva letras.";
  const dir = c.direccion.trim();
  if (!dir) e.direccion = "Escribe la dirección.";
  else if (dir.length < 6) e.direccion = "La dirección es muy corta; sé más específico.";
  else if (!/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ#\-_ ]+$/.test(dir))
    e.direccion = "La dirección solo lleva letras, números y # - _.";
  const tel = c.telefono.trim();
  if (!tel) e.telefono = "Escribe el teléfono.";
  else if (!/^[0-9]+$/.test(tel)) e.telefono = "El teléfono solo lleva números.";
  else if (tel.length < 7 || tel.length > 10) e.telefono = "El teléfono lleva de 7 a 10 números.";
  const correo = c.correo.trim();
  if (!correo) e.correo = "Escribe el correo.";
  else if (correo.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) e.correo = "Revisa el correo.";
  if (c.ciudadId === null) e.ciudad = "Elige la ciudad.";
  return e;
}

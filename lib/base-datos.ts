/**
 * Reglas de "Base de datos" (pages/base_datos, crear_sala,
 * cliente_final_detalles y los modales de crear ciudad y cliente). Lógica pura.
 */
import { rolEn } from "./permisos";
import { iniciaPor } from "./visitas";

export const PESTANAS_BD = [
  { id: "ciudades", texto: "Ciudades" },
  { id: "clientes", texto: "Clientes" },
  { id: "salas", texto: "Salas u obras" },
  { id: "finales", texto: "Clientes finales" },
] as const;
export type PestanaBD = (typeof PESTANAS_BD)[number]["id"];

export const TIPOS_CLIENTE_NUEVO = ["Distribuidor", "Constructor"] as const;
export const ROLES_ASESOR_NUEVA_SALA = ["comercial", "coordinador_comercial"];

/** Cambiar el nombre del cliente final: solo desarrollador y mac. */
export const puedeCambiarNombreConsumidor = (rol: string | null) => rolEn(["desarrollador", "mac"], rol);

const coincide = (q: string, campos: (string | null | undefined)[]) => {
  const t = q.trim();
  return !t || campos.some((c) => iniciaPor(t, c ?? "null"));
};

export type CiudadBD = { id: number; ciudad: string | null; departamento: string | null; pais: string | null; zona: string | null };
export const filtrarCiudades = (l: CiudadBD[], q: string) => l.filter((c) => coincide(q, [c.ciudad, c.departamento, c.pais, c.zona]));

export type ClienteBD = { id: number; nit: string | null; nombre: string | null; tipo_de_cliente: string | null };
export const filtrarClientes = (l: ClienteBD[], q: string) => l.filter((c) => coincide(q, [c.nit, c.nombre]));

export type SalaBD = {
  id: number;
  nombre: string | null;
  cliente_nombre: string | null;
  cliente_nit: string | null;
  nombre_contacto: string | null;
  ciudad: string | null;
  coordinador_nombre: string | null;
  direccion: string | null;
};
export const filtrarSalasBD = (l: SalaBD[], q: string) =>
  l.filter((s) => coincide(q, [s.nombre, s.cliente_nombre, s.cliente_nit, s.nombre_contacto, s.ciudad, s.coordinador_nombre]));

export type ConsumidorBD = {
  id: number;
  contacto: string | null;
  cedula: string | null;
  direccion: string | null;
  ciudad: string | null;
  telefono: string | null;
  correo_electronico: string | null;
};
export const filtrarConsumidores = (l: ConsumidorBD[], q: string) =>
  l.filter((c) => coincide(q, [c.contacto, c.cedula, c.direccion, c.ciudad, c.telefono, c.correo_electronico]));

type Errores<K extends string> = Partial<Record<K, string>>;
const LETRAS = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;

export type NuevaCiudad = { pais: string; departamento: string; ciudad: string; zonaId: number | null };
export function validarCiudad(c: NuevaCiudad): Errores<keyof NuevaCiudad> {
  const e: Errores<keyof NuevaCiudad> = {};
  for (const [campo, nombre] of [["pais", "país"], ["departamento", "departamento"], ["ciudad", "ciudad"]] as const) {
    const v = c[campo].trim();
    if (!v) e[campo] = `Escribe el ${nombre === "ciudad" ? "nombre de la ciudad" : nombre}.`;
    else if (v.length < 4 || v.length > 25 || !LETRAS.test(v)) e[campo] = `Escribe un ${nombre} válido: de 4 a 25 letras.`;
  }
  if (c.zonaId === null) e.zonaId = "Elige la zona.";
  return e;
}

export type NuevoCliente = { tipo: string; nit: string; nombre: string };
export function validarCliente(c: NuevoCliente): Errores<keyof NuevoCliente> {
  const e: Errores<keyof NuevoCliente> = {};
  if (!(TIPOS_CLIENTE_NUEVO as readonly string[]).includes(c.tipo)) e.tipo = "Elige entre distribuidor y constructor.";
  const nit = c.nit.trim();
  if (!nit) e.nit = "Escribe el NIT.";
  else if (nit.length < 8 || nit.length > 14 || !/^[0-9]+$/.test(nit)) e.nit = "Escribe un NIT válido: de 8 a 14 números.";
  const nombre = c.nombre.trim();
  if (!nombre) e.nombre = "Escribe el nombre.";
  else if (nombre.length < 4 || nombre.length > 100) e.nombre = "Escribe un nombre válido: de 4 a 100 caracteres.";
  return e;
}

export type NuevaSala = {
  clienteId: number | null;
  nombre: string;
  direccion: string;
  contacto: string;
  telefono: string;
  ciudadId: number | null;
  asesorId: number | null;
};
export function validarNuevaSala(s: NuevaSala): Errores<keyof NuevaSala> {
  const e: Errores<keyof NuevaSala> = {};
  if (s.clienteId === null) e.clienteId = "Elige el cliente.";
  const nombre = s.nombre.trim();
  if (!nombre) e.nombre = "Escribe el nombre de la sala u obra.";
  else if (nombre.length < 5) e.nombre = "El nombre está muy corto; sé más específico.";
  const dir = s.direccion.trim();
  if (!dir) e.direccion = "Escribe la dirección.";
  else if (dir.length < 7) e.direccion = "Escribe una dirección válida; sé más específico.";
  else if (!/^[a-zA-ZñÑ0-9áéíóúÁÉÍÓÚ\s\-_#,.]+$/.test(dir)) e.direccion = "La dirección solo puede tener números, letras, - _ # , o espacios.";
  const contacto = s.contacto.trim();
  if (!contacto) e.contacto = "Escribe la persona de contacto.";
  else if (contacto.length < 5) e.contacto = "El nombre está muy corto; sé más específico.";
  else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s-]*$/.test(contacto)) e.contacto = "No se permiten números ni caracteres especiales.";
  const tel = s.telefono.trim();
  if (!tel) e.telefono = "Escribe el teléfono.";
  else if (tel.length < 7) e.telefono = "Escribe un teléfono válido.";
  else if (!/^[0-9+,]*$/.test(tel)) e.telefono = "Solo se permiten números y el símbolo +.";
  if (s.ciudadId === null) e.ciudadId = "Elige una ciudad.";
  if (s.asesorId === null) e.asesorId = "Elige el asesor comercial.";
  return e;
}

export type EdicionConsumidor = {
  nombre: string;
  telefono: string;
  direccion: string;
  referencia: string;
  correo: string;
  ciudadId: number | null;
};
export function validarEdicionConsumidor(c: EdicionConsumidor): Errores<keyof EdicionConsumidor> {
  const e: Errores<keyof EdicionConsumidor> = {};
  if (!c.nombre.trim()) e.nombre = "Escribe el nombre.";
  const dir = c.direccion.trim();
  if (!dir) e.direccion = "Escribe la dirección.";
  else if (dir.length < 6) e.direccion = "La dirección es muy corta; sé más específico.";
  else if (!/^[a-zA-ZñÑ0-9áéíóúÁÉÍÓÚ\s\-_#]+$/.test(dir)) e.direccion = "La dirección solo lleva letras, números y # - _.";
  const tel = c.telefono.trim();
  if (!tel) e.telefono = "Escribe el teléfono.";
  else if (tel.length < 7) e.telefono = "Escribe un teléfono válido.";
  else if (!/^[0-9+,_ -]*$/.test(tel)) e.telefono = "Solo se permiten números y + , - _";
  const correo = c.correo.trim();
  if (!correo) e.correo = "Escribe el correo.";
  else if (correo.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) e.correo = "Revisa el correo.";
  if (c.ciudadId === null) e.ciudadId = "Elige la ciudad.";
  return e;
}

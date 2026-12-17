/**
 * Reglas de "Exhibiciones" y del detalle de la sala (pages/exhibiciones,
 * pages/sala_details, components/agregar_producto_exhibicion). Lógica pura.
 */
import { rolEn } from "./permisos";
import { iniciaPor } from "./visitas";

export const BUCKET_EXHIBICIONES = "exhibiciones";

export type Sala = {
  id: number;
  nombre: string | null;
  cliente_nombre: string | null;
  cliente_tipo: string | null;
  cliente_nit: string | null;
  direccion: string | null;
  nombre_contacto: string | null;
  telefono: string | null;
  nit: string | null;
  ciudad: string | null;
  ciudad_id: number | null;
  departamento: string | null;
  zona: string | null;
  pais: string | null;
  coordinador_nombre: string | null;
  coordinador_id: number | null;
  asesor_id: number | null;
  asesor_comercial_nombre: string | null;
  activo: boolean | null;
  pop_banos: boolean | null;
  pop_cocinas: boolean | null;
  pop_labores: boolean | null;
  pop_hidros: boolean | null;
  pop_no_aplica: boolean | null;
  permite_exhibir: boolean | null;
  fotos: string[] | null;
  sharepoint_id: number | null;
  ultimo_mantenimiento_fecha_cierre: string | null;
  ultimo_mantenimiento_consecutivo: string | null;
};

export const COLUMNAS_SALA =
  "id, nombre, cliente_nombre, cliente_tipo, cliente_nit, direccion, nombre_contacto, telefono, nit, ciudad, ciudad_id, departamento, zona, pais, coordinador_nombre, coordinador_id, asesor_id, asesor_comercial_nombre, activo, pop_banos, pop_cocinas, pop_labores, pop_hidros, pop_no_aplica, permite_exhibir, fotos, sharepoint_id, ultimo_mantenimiento_fecha_cierre, ultimo_mantenimiento_consecutivo";

/** Tipos de cliente que lista Exhibiciones. */
export const TIPOS_CLIENTE_EXHIBICION = ["Distribuidor", "Propio"];

/** Comercial, promotor y asesor técnico solo ven sus salas y las de sus colaboradores. */
export const soloSalasPropias = (rol: string | null) => rolEn(["comercial", "promotor", "asesor_tecnico"], rol);

export function salaEnAlcance(
  s: Pick<Sala, "asesor_id" | "cliente_tipo">,
  usuario: { id: number; rol: string | null; colaboradores: number[] },
): boolean {
  if (!TIPOS_CLIENTE_EXHIBICION.includes(s.cliente_tipo ?? "")) return false;
  if (!soloSalasPropias(usuario.rol)) return true;
  return s.asesor_id !== null && [usuario.id, ...usuario.colaboradores].includes(s.asesor_id);
}

/** Filtro por asesor en la lista. */
export const puedeFiltrarAsesorSala = (rol: string | null) =>
  rolEn(["desarrollador", "mac", "coordinador_comercial", "director_comercial", "gerente"], rol);

/** Cambiar el asesor de la sala. */
export const puedeCambiarAsesorSala = (rol: string | null) =>
  rolEn(["desarrollador", "mac", "coordinador_comercial", "gerente"], rol);

/** Enlace a la lista de SharePoint. */
export const puedeVerSharepoint = (rol: string | null) => rolEn(["desarrollador", "mac"], rol);

export const ROLES_ASESOR_SALA = ["comercial", "mac", "coordinador_comercial", "director_comercial", "ecommerce"];

export const OPCIONES_MANTENIMIENTO = [
  { id: "ninguno", texto: "No registra" },
  { id: "2", texto: "Más de 2 meses" },
  { id: "3", texto: "Más de 3 meses" },
  { id: "4", texto: "Más de 4 meses" },
  { id: "5", texto: "Más de 5 meses" },
] as const;

/** AAAA-MM-DD de hace `meses` meses (mismo día), como `esMayorADosMeses` de FlutterFlow. */
export function haceMeses(hoy: string, meses: number): string {
  const [a, m, d] = hoy.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 - meses, d)).toISOString().slice(0, 10);
}

export type FiltrosSalas = { q: string; asesor: number | null; mantenimiento: string };

export function filtrarSalas(lista: Sala[], f: FiltrosSalas, hoy: string): Sala[] {
  const q = f.q.trim();
  return lista.filter((s) => {
    const texto =
      !q ||
      [
        s.nombre,
        s.cliente_nombre,
        s.direccion,
        s.nombre_contacto,
        s.ciudad,
        s.departamento,
        s.zona,
        s.coordinador_nombre,
        s.nit,
        s.cliente_nit,
      ].some((c) => iniciaPor(q, c ?? "null"));
    const ultimo = s.ultimo_mantenimiento_fecha_cierre?.slice(0, 10) ?? null;
    const mant =
      !f.mantenimiento ||
      (f.mantenimiento === "ninguno" ? ultimo === null : ultimo !== null && ultimo < haceMeses(hoy, Number(f.mantenimiento)));
    return texto && mant && (f.asesor === null || s.asesor_id === f.asesor);
  });
}

export type DatosSala = {
  nombre: string;
  contacto: string;
  telefono: string;
  direccion: string;
  nit: string;
  ciudadId: number | null;
  activo: boolean;
  popBanos: boolean;
  popCocinas: boolean;
  popLabores: boolean;
  popHidros: boolean;
  popNoAplica: boolean;
  permiteExhibir: boolean;
  asesorId: number | null;
};

/** Validadores del formulario de la sala (sala_details_model). */
export function validarSala(d: DatosSala): Partial<Record<keyof DatosSala, string>> {
  const e: Partial<Record<keyof DatosSala, string>> = {};
  const nit = d.nit.trim();
  if (!nit) e.nit = "Escribe el NIT.";
  else if (nit.length < 5) e.nit = "El NIT está muy corto.";
  else if (!/^[\d-]+$/.test(nit)) e.nit = "Escribe un NIT válido: solo números y guiones.";
  if (!d.nombre.trim()) e.nombre = "Escribe el nombre de la sala.";
  const contacto = d.contacto.trim();
  if (!contacto) e.contacto = "Escribe la persona de contacto.";
  else if (contacto.length < 5) e.contacto = "El nombre está muy corto; sé más específico.";
  else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s\-/]*$/.test(contacto)) e.contacto = "No se permiten números ni caracteres especiales.";
  const tel = d.telefono.trim();
  if (!tel) e.telefono = "Escribe el teléfono.";
  else if (tel.length < 7) e.telefono = "Escribe un teléfono válido.";
  else if (!/^[0-9+-]*$/.test(tel)) e.telefono = "Solo se permiten números, + y -.";
  if (!d.direccion.trim()) e.direccion = "Escribe la dirección.";
  if (d.ciudadId === null) e.ciudadId = "La ciudad no puede quedar vacía; elige una.";
  return e;
}

/** ¿La URL es un archivo del bucket `exhibiciones`? */
export function urlExhibicionValida(url: string, baseSupabase: string, salaId: number): boolean {
  const prefijo = `${baseSupabase.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET_EXHIBICIONES}/salas/${salaId}/`;
  return url.startsWith(prefijo) && /^[\w.-]+$/.test(url.slice(prefijo.length));
}

/** Pregunta "¿El mueble tiene la marca de Firplak?" para muebles (mbl o mueble). */
export const esMueble = (nombre: string | null) => iniciaPor("mbl", nombre ?? "") || iniciaPor("mueble", nombre ?? "");

/** Canal del mantenimiento: ids 515 y 516 son ecommerce en FlutterFlow. */
export const canalMantenimiento = (salaId: number) =>
  salaId === 515 || salaId === 516 ? "canal_propio_ecommerce" : "canal_ditribuidor";

export const OBSERVACION_MANTENIMIENTO = "Se requiere mantenimiento para todos los productos de la Sala";

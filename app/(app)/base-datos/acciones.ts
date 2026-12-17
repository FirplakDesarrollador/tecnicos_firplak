"use server";

/** Acciones de Base de datos (desarrollador, mac, coordinador_comercial). */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { usuarioDelModulo } from "@/lib/datos/sesion";
import { aTextoBase, ahoraBogota } from "@/lib/fechas";
import {
  ROLES_ASESOR_NUEVA_SALA,
  puedeCambiarNombreConsumidor,
  validarCiudad,
  validarCliente,
  validarEdicionConsumidor,
  validarNuevaSala,
  type EdicionConsumidor,
  type NuevaCiudad,
  type NuevaSala,
  type NuevoCliente,
} from "@/lib/base-datos";
import { validarClienteFinal } from "@/lib/solicitud";

export type Resultado =
  | { ok: true; mensaje: string; id?: number }
  | { ok: false; error: string; campos?: Record<string, string> };

const MODULO = "base-datos";
const ERROR_CONEXION = "No pudimos guardar. Revisa tu conexión e intenta de nuevo.";
const SIN_PERMISO: Resultado = { ok: false, error: "Tu rol no puede editar la base de datos." };
const conCampos = (campos: Record<string, string | undefined>): Resultado | null =>
  Object.keys(campos).length > 0
    ? { ok: false, error: "Revisa los campos marcados.", campos: campos as Record<string, string> }
    : null;

export async function crearCiudad(c: NuevaCiudad): Promise<Resultado> {
  if (!(await usuarioDelModulo(MODULO))) return SIN_PERMISO;
  const invalido = conCampos(validarCiudad(c));
  if (invalido) return invalido;
  const supabase = await createClient();
  const { error } = await supabase.from("Ciudades").insert({
    pais: c.pais.trim(),
    ciudad: c.ciudad.trim(),
    departamento: c.departamento.trim(),
    zona_id: c.zonaId,
    created_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: ERROR_CONEXION };
  revalidatePath("/base-datos");
  return { ok: true, mensaje: "Ciudad creada." };
}

export async function crearCliente(c: NuevoCliente): Promise<Resultado> {
  if (!(await usuarioDelModulo(MODULO))) return SIN_PERMISO;
  const invalido = conCampos(validarCliente(c));
  if (invalido) return invalido;
  const supabase = await createClient();
  const { error } = await supabase.from("Clientes").insert({
    created_at: new Date().toISOString(),
    tipo_de_cliente: c.tipo,
    nit: c.nit.trim(),
    nombre: c.nombre.trim(),
  });
  if (error) return { ok: false, error: ERROR_CONEXION };
  revalidatePath("/base-datos");
  return { ok: true, mensaje: "Cliente creado." };
}

export type OpcionCliente = { id: number; nombre: string; nit: string | null };

export async function clientesPorTipo(tipo: string): Promise<OpcionCliente[]> {
  if (!(await usuarioDelModulo(MODULO))) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("Clientes")
    .select("id, nombre, nit")
    .eq("tipo_de_cliente", tipo)
    .order("nombre", { ascending: true })
    .limit(1000);
  return (data ?? []).map((c) => ({ id: Number(c.id), nombre: c.nombre ?? "", nit: c.nit }));
}

/** Crear sala u obra (pages/crear_sala). El NIT es el del cliente elegido. */
export async function crearSala(s: NuevaSala): Promise<Resultado> {
  const usuario = await usuarioDelModulo(MODULO);
  if (!usuario) return SIN_PERMISO;
  const invalido = conCampos(validarNuevaSala(s));
  if (invalido) return invalido;
  const supabase = await createClient();
  const [cliente, asesor] = await Promise.all([
    supabase.from("Clientes").select("id, nit").eq("id", s.clienteId!).maybeSingle(),
    supabase.from("Usuarios").select("rol").eq("id", s.asesorId!).maybeSingle(),
  ]);
  if (!cliente.data) return { ok: false, error: "El cliente no existe.", campos: { clienteId: "Elige el cliente." } };
  if (!asesor.data || !ROLES_ASESOR_NUEVA_SALA.includes(asesor.data.rol))
    return { ok: false, error: "Elige un asesor comercial válido.", campos: { asesorId: "Elige el asesor comercial." } };
  const { data, error } = await supabase
    .from("Ubicaciones")
    .insert({
      created_at: new Date().toISOString(),
      cliente_id: s.clienteId,
      nombre_contacto: s.contacto.trim(),
      telefono: s.telefono.trim(),
      nombre: s.nombre.trim(),
      direccion: s.direccion.trim(),
      nit: cliente.data.nit,
      ciudad_id: s.ciudadId,
      asesor_id: s.asesorId,
      activo: true,
      pop_banos: false,
      pop_cocinas: false,
      pop_labores: false,
      pop_hidros: false,
      pop_no_aplica: false,
      permite_exhibir: false,
      modified_at: aTextoBase(ahoraBogota()),
      modified_by: usuario.id,
      fotos: [],
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: ERROR_CONEXION };
  revalidatePath("/base-datos");
  return { ok: true, mensaje: "Sala u obra creada.", id: Number(data.id) };
}

export type NuevoConsumidor = {
  cedula: string;
  nombre: string;
  direccion: string;
  descripcionDireccion: string;
  telefono: string;
  correo: string;
  ciudadId: number | null;
};

/** Crear cliente final (componente crear_cliente_final), con las reglas de Solicitar servicio. */
export async function crearConsumidor(c: NuevoConsumidor): Promise<Resultado> {
  if (!(await usuarioDelModulo(MODULO))) return SIN_PERMISO;
  const errores = validarClienteFinal(c);
  const invalido = conCampos(errores);
  if (invalido) return invalido;
  const supabase = await createClient();
  const { data: existe } = await supabase.from("Consumidores").select("id").eq("cedula", c.cedula.trim()).limit(1);
  if (existe && existe.length > 0) return { ok: false, error: "Ya hay un cliente final con esa cédula.", campos: { cedula: "Ya existe." } };
  const { data, error } = await supabase
    .from("Consumidores")
    .insert({
      cedula: c.cedula.trim(),
      contacto: c.nombre.trim(),
      telefono: c.telefono.trim(),
      direccion: c.direccion.trim(),
      descripcion_direccion: c.descripcionDireccion.trim() || null,
      ciudad_id: c.ciudadId,
      correo_electronico: c.correo.trim(),
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: ERROR_CONEXION };
  revalidatePath("/base-datos");
  return { ok: true, mensaje: "Cliente final creado.", id: Number(data.id) };
}

/** Editar cliente final (cliente_final_detalles). El nombre solo lo cambian desarrollador y mac. */
export async function actualizarConsumidor(id: number, c: EdicionConsumidor): Promise<Resultado> {
  const usuario = await usuarioDelModulo(MODULO);
  if (!usuario) return SIN_PERMISO;
  const invalido = conCampos(validarEdicionConsumidor(c));
  if (invalido) return invalido;
  const supabase = await createClient();
  const { data: actual } = await supabase.from("Consumidores").select("id, contacto").eq("id", id).maybeSingle();
  if (!actual) return { ok: false, error: "No encontramos el cliente final." };
  const { error } = await supabase
    .from("Consumidores")
    .update({
      telefono: c.telefono.trim(),
      direccion: c.direccion.trim(),
      descripcion_direccion: c.referencia.trim(),
      ciudad_id: c.ciudadId,
      correo_electronico: c.correo.trim(),
      contacto: puedeCambiarNombreConsumidor(usuario.rol) ? c.nombre.trim() : actual.contacto,
    })
    .eq("id", id);
  if (error) return { ok: false, error: ERROR_CONEXION };
  revalidatePath(`/base-datos/clientes-finales/${id}`);
  return { ok: true, mensaje: "Cliente final actualizado." };
}

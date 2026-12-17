"use server";

/**
 * Acciones de "Solicitar servicio". Escriben las mismas tablas y columnas que
 * la app de FlutterFlow: `Servicios`, `Comentarios` (tipo solicitud_servicio),
 * `productos_servicios`, `Repuestos_Servicios` y, al crear un cliente final,
 * `Consumidores`. Todo con la sesión del usuario y comprobando su rol.
 */
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { puedeVerModulo } from "@/lib/permisos";
import { usuarioDelModulo } from "@/lib/datos/sesion";
import { aTextoBase, ahoraBogota } from "@/lib/fechas";
import {
  DECISION_NO_APLICA,
  GRUPOS_PRODUCTO,
  UBICACION_ECOMMERCE,
  aprobacionesIniciales,
  armarConsecutivo,
  asesorMac,
  esFacturadoForzado,
  permiteFacturado,
  requiereClienteFinal,
  requiereDecisionCliente,
  validarClienteFinal,
  validarSolicitud,
  type BorradorSolicitud,
} from "@/lib/solicitud";
import { iniciaPor, urlDocumentoValida } from "@/lib/visitas";

const MODULO = "solicitar-servicio";
const SIN_PERMISO = "Tu rol no puede solicitar servicios.";
const ERROR_CONEXION = "No pudimos completar la acción. Revisa tu conexión e intenta de nuevo.";

/** Quita los caracteres que rompen el filtro `or` de PostgREST. */
const limpiarBusqueda = (q: string) => q.replace(/[,()%*\\]/g, " ").trim().slice(0, 60);

export type Lugar = {
  id: number;
  nombre: string | null;
  cliente: string | null;
  nit: string | null;
  direccion: string | null;
  ciudad: string | null;
  contacto: string | null;
  telefono: string | null;
  coordinadorId: number | null;
};

/** Buscador de cliente o sala (componente buscador_cliente_copy). */
export async function buscarLugares(q: string): Promise<Lugar[] | { error: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { error: SIN_PERMISO };
  const texto = limpiarBusqueda(q);
  if (texto.length < 2) return [];
  const supabase = await createClient();
  const patron = `%${texto}%`;
  const { data, error } = await supabase
    .from("query_ubicaciones")
    .select("id, nombre, cliente_nombre, nit, direccion, ciudad, nombre_contacto, telefono, coordinador_id")
    .or(
      `cliente_nombre.ilike.${patron},nit.ilike.${patron},cliente_nit.ilike.${patron},direccion.ilike.${patron}`,
    )
    .order("nombre", { ascending: true })
    .limit(30);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map((u) => ({
    id: Number(u.id),
    nombre: u.nombre,
    cliente: u.cliente_nombre,
    nit: u.nit,
    direccion: u.direccion,
    ciudad: u.ciudad,
    contacto: u.nombre_contacto,
    telefono: u.telefono,
    coordinadorId: u.coordinador_id === null ? null : Number(u.coordinador_id),
  }));
}

export type ClienteFinal = {
  id: number;
  cedula: string | null;
  contacto: string | null;
  telefono: string | null;
  direccion: string | null;
  ciudad: string | null;
  coordinadorId: number | null;
};

const COLUMNAS_CONSUMIDOR = "id, cedula, contacto, telefono, direccion, ciudad, coordinador_id";

function aClienteFinal(c: Record<string, unknown>): ClienteFinal {
  return {
    id: Number(c.id),
    cedula: (c.cedula as string) ?? null,
    contacto: (c.contacto as string) ?? null,
    telefono: (c.telefono as string) ?? null,
    direccion: (c.direccion as string) ?? null,
    ciudad: (c.ciudad as string) ?? null,
    coordinadorId: c.coordinador_id == null ? null : Number(c.coordinador_id),
  };
}

/** Buscador de cliente final: por cédula o por nombre, desde 4 caracteres. */
export async function buscarClientesFinales(
  q: string,
  por: "cedula" | "nombre",
): Promise<ClienteFinal[] | { error: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { error: SIN_PERMISO };
  const texto = limpiarBusqueda(q);
  if (texto.length <= 3) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_consumidores")
    .select(COLUMNAS_CONSUMIDOR)
    .ilike(por === "nombre" ? "contacto" : "cedula", `${texto}%`)
    .order("contacto", { ascending: true })
    .limit(20);
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map(aClienteFinal);
}

export type Ciudad = { id: number; ciudad: string; departamento: string | null };

export async function listarCiudades(): Promise<Ciudad[] | { error: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { error: SIN_PERMISO };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_ciudades")
    .select("id, ciudad, departamento")
    .order("ciudad", { ascending: true });
  if (error) return { error: ERROR_CONEXION };
  return (data ?? []).map((c) => ({ id: Number(c.id), ciudad: c.ciudad ?? "", departamento: c.departamento }));
}

export type NuevoClienteFinal = {
  cedula: string;
  nombre: string;
  direccion: string;
  descripcionDireccion: string;
  telefono: string;
  correo: string;
  ciudadId: number | null;
};

/** Crea el cliente final en `Consumidores` (componente crear_cliente_final). */
export async function crearClienteFinal(
  datos: NuevoClienteFinal,
): Promise<{ ok: true; cliente: ClienteFinal } | { ok: false; errores: Record<string, string>; error?: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { ok: false, errores: {}, error: SIN_PERMISO };
  const errores = validarClienteFinal(datos);
  if (Object.keys(errores).length > 0) return { ok: false, errores: errores as Record<string, string> };
  const supabase = await createClient();
  const { data: existe } = await supabase
    .from("Consumidores")
    .select("id")
    .eq("cedula", datos.cedula.trim())
    .limit(1);
  if (existe && existe.length > 0) {
    return { ok: false, errores: { cedula: "Ya hay un cliente final con esa cédula. Búscalo por cédula." } };
  }
  const { data, error } = await supabase
    .from("Consumidores")
    .insert({
      cedula: datos.cedula.trim(),
      contacto: datos.nombre.trim(),
      telefono: datos.telefono.trim(),
      direccion: datos.direccion.trim(),
      descripcion_direccion: datos.descripcionDireccion.trim() || null,
      ciudad_id: datos.ciudadId,
      correo_electronico: datos.correo.trim(),
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, errores: {}, error: ERROR_CONEXION };
  const { data: fila } = await supabase
    .from("query_consumidores")
    .select(COLUMNAS_CONSUMIDOR)
    .eq("id", data.id)
    .single();
  return { ok: true, cliente: aClienteFinal(fila ?? { id: data.id, ...datos, contacto: datos.nombre }) };
}

export type ProductoOpcion = { id: number; nombre: string; sku: string; detalle: string };

/** Buscador de productos: por grupo y luego por nombre, SKU o color. */
export async function buscarProductos(grupo: string, q: string): Promise<ProductoOpcion[] | { error: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { error: SIN_PERMISO };
  if (!(GRUPOS_PRODUCTO as readonly string[]).includes(grupo)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Productos")
    .select("id, nombre, sku, color_base, color_mueble")
    .eq("grupo", grupo)
    .order("nombre", { ascending: true })
    .limit(3000);
  if (error) return { error: ERROR_CONEXION };
  const texto = q.trim();
  return (data ?? [])
    .filter(
      (p) =>
        iniciaPor(texto, p.nombre) ||
        iniciaPor(texto, p.sku) ||
        iniciaPor(texto, p.color_base) ||
        iniciaPor(texto, p.color_mueble),
    )
    .slice(0, 40)
    .map((p) => ({
      id: Number(p.id),
      nombre: p.nombre,
      sku: p.sku,
      detalle: [p.color_base, p.color_mueble].filter(Boolean).join(" · "),
    }));
}

export type RepuestoOpcion = { id: number; nombre: string; sku: string };

export async function buscarRepuestos(q: string): Promise<RepuestoOpcion[] | { error: string }> {
  if (!(await usuarioDelModulo(MODULO))) return { error: SIN_PERMISO };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Repuestos")
    .select("id, nombre, sku")
    .order("nombre", { ascending: true })
    .limit(5000);
  if (error) return { error: ERROR_CONEXION };
  const texto = q.trim();
  return (data ?? [])
    .filter((r) => iniciaPor(texto, r.nombre) || iniciaPor(texto, r.sku))
    .slice(0, 40)
    .map((r) => ({ id: Number(r.id), nombre: r.nombre, sku: r.sku }));
}

export type EnvioSolicitud = {
  numero: number;
  tipo: string | null;
  canal: string | null;
  numeroPedido: string;
  facturado: boolean;
  decisionCliente: string | null;
  aplicaClienteFinal: boolean;
  lugarId: number | null;
  clienteFinalId: number | null;
  productos: { id: number; cantidad: number }[];
  repuestos: { id: number; cantidad: number }[];
  observaciones: string;
  adjuntos: string[];
  soportesPago: string[];
  /** Si viene de Solicitudes de clientes: se borra al crear el servicio (como FlutterFlow). */
  solicitudId?: number | null;
};

export type ResultadoSolicitud =
  | { ok: true; consecutivo: string }
  | { ok: false; errores: string[] };

export async function crearSolicitud(envio: EnvioSolicitud): Promise<ResultadoSolicitud> {
  const usuario = await usuarioDelModulo(MODULO);
  if (!usuario) return { ok: false, errores: [SIN_PERMISO] };
  if (usuario.rol === "distribuidores") return { ok: false, errores: [SIN_PERMISO] };
  if (!Number.isSafeInteger(envio.numero) || envio.numero <= 0)
    return { ok: false, errores: ["Vuelve a abrir la página para tomar un consecutivo nuevo."] };

  const supabase = await createClient();
  const ecommerce = envio.canal === "canal_propio_ecommerce";

  const solicitudId = envio.solicitudId ?? null;
  if (solicitudId !== null) {
    if (!Number.isSafeInteger(solicitudId) || !puedeVerModulo(usuario.rol, "solicitudes"))
      return { ok: false, errores: [SIN_PERMISO] };
    const { data: sol, error: e } = await supabase.from("solicitudes_clientes").select("id").eq("id", solicitudId).maybeSingle();
    if (e) return { ok: false, errores: [ERROR_CONEXION] };
    if (!sol) return { ok: false, errores: ["La solicitud del cliente ya se convirtió o se borró."] };
  }

  // Lugar y cliente final se releen de la base: no se confía en lo que llega del navegador.
  const [lugarR, clienteR] = await Promise.all([
    !ecommerce && envio.lugarId
      ? supabase
          .from("query_ubicaciones")
          .select("id, direccion, nombre_contacto, telefono, coordinador_id")
          .eq("id", envio.lugarId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    envio.clienteFinalId
      ? supabase
          .from("query_consumidores")
          .select("id, direccion, contacto, telefono, coordinador_id")
          .eq("id", envio.clienteFinalId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (lugarR.error || clienteR.error) return { ok: false, errores: [ERROR_CONEXION] };
  const l = lugarR.data;
  const c = clienteR.data;

  const facturado = esFacturadoForzado(envio.tipo) || (permiteFacturado(envio.tipo) && envio.facturado);
  const borrador: BorradorSolicitud = {
    tipo: envio.tipo,
    canal: envio.canal,
    numeroPedido: envio.numeroPedido,
    facturado,
    decisionCliente: requiereDecisionCliente(envio.tipo) ? envio.decisionCliente : null,
    aplicaClienteFinal: envio.aplicaClienteFinal,
    lugar: l
      ? {
          id: Number(l.id),
          direccion: l.direccion,
          contacto: l.nombre_contacto,
          telefono: l.telefono,
          coordinadorId: l.coordinador_id === null ? null : Number(l.coordinador_id),
        }
      : null,
    clienteFinal: c
      ? {
          id: Number(c.id),
          direccion: c.direccion,
          contacto: c.contacto,
          telefono: c.telefono,
          coordinadorId: c.coordinador_id === null ? null : Number(c.coordinador_id),
        }
      : null,
    productos: envio.productos,
    repuestos: envio.repuestos,
    observaciones: envio.observaciones,
  };
  const errores = validarSolicitud(borrador);
  if (errores.length > 0) return { ok: false, errores };

  const tipo = envio.tipo!;
  const consecutivo = armarConsecutivo({
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    tipo,
    numero: envio.numero,
    facturado,
  });

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const adjuntos = envio.adjuntos.filter((u) => urlDocumentoValida(u, base, consecutivo)).slice(0, 30);
  const soportes = envio.soportesPago.filter((u) => adjuntos.includes(u));

  const { data: repetido } = await supabase
    .from("Servicios")
    .select("id")
    .eq("consecutivo", consecutivo)
    .limit(1);
  if (repetido && repetido.length > 0) {
    return { ok: false, errores: ["Ese consecutivo ya existe. Vuelve a abrir la página para tomar uno nuevo."] };
  }

  // Como FlutterFlow: el cliente final cuenta solo si aplica (o es E-commerce).
  const conCliente = requiereClienteFinal(envio.canal, envio.aplicaClienteFinal)
    ? borrador.clienteFinal
    : null;
  const aprob = aprobacionesIniciales(tipo, facturado);
  const ahora = new Date().toISOString();

  const { data: servicio, error: errorServicio } = await supabase
    .from("Servicios")
    .insert({
      created_at: ahora,
      consecutivo,
      numero_de_pedido: envio.numeroPedido.trim() || null,
      comercial_id: usuario.id,
      consumidor_id: conCliente?.id ?? null,
      estado: true,
      ubicacion_id: ecommerce ? UBICACION_ECOMMERCE : borrador.lugar!.id,
      coordinador_id: conCliente ? conCliente.coordinadorId : (borrador.lugar?.coordinadorId ?? null),
      tipo_de_servicio: tipo,
      canal_de_venta: envio.canal,
      facturado,
      sharepoint_uid: randomUUID(),
      creado_desde: "supabase",
      decision_cliente: borrador.decisionCliente ?? DECISION_NO_APLICA,
      aprobacion_director: aprob.aprobacion_director,
      aprobacion_logistica: aprob.aprobacion_logistica,
      aprobacion_mac: aprob.aprobacion_mac,
      aplica_tecnico: aprob.aplica_tecnico,
      asesor_mac_id: asesorMac(usuario),
      service_parent_id: null,
      soportes_pago: soportes,
    })
    .select("id")
    .single();
  if (errorServicio || !servicio) return { ok: false, errores: [ERROR_CONEXION] };

  const servicioId = servicio.id;
  const pasos = await Promise.all([
    supabase.from("Comentarios").insert({
      created_at: aTextoBase(ahoraBogota()),
      servicio_id: servicioId,
      contenido: envio.observaciones.trim(),
      documentos: adjuntos,
      usuario_id: usuario.id,
      tipo: "solicitud_servicio",
    }),
    supabase.from("productos_servicios").insert(
      envio.productos.map((p) => ({
        created_at: ahora,
        servicio_id: servicioId,
        producto_id: p.id,
        cantidad: p.cantidad,
      })),
    ),
    envio.repuestos.length > 0
      ? supabase.from("Repuestos_Servicios").insert(
          envio.repuestos.map((r) => ({
            created_at: ahora,
            servicio_id: servicioId,
            repuesto_id: r.id,
            cantidad: r.cantidad > 0 ? r.cantidad : 1,
          })),
        )
      : Promise.resolve({ error: null }),
  ]);
  revalidatePath("/", "layout");
  if (pasos.some((p) => p.error)) {
    return {
      ok: false,
      errores: [
        `El servicio ${consecutivo} se creó, pero no se guardaron todas sus observaciones, productos o repuestos. Avisa a coordinación para completarlo.`,
      ],
    };
  }
  if (solicitudId !== null) {
    await supabase.from("solicitudes_clientes").delete().eq("id", solicitudId);
    revalidatePath("/solicitudes");
  }
  return { ok: true, consecutivo };
}

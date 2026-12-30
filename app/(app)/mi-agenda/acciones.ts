"use server";

/**
 * Acciones del técnico sobre su agenda. Cada una escribe las mismas tablas,
 * columnas y valores que la app de FlutterFlow (ver
 * docs/analisis-modulos-tecnico.md). Antes de escribir se comprueba en el
 * servidor que la visita sea del técnico de la sesión y que el paso esté
 * permitido, porque las políticas RLS actuales no lo garantizan.
 */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  listarAgenda,
  listarVisitasAbiertas,
  obtenerSesionTecnico,
  obtenerVisita,
  type Tecnico,
} from "@/lib/datos/agenda";
import {
  aTextoBase,
  ahoraBogota,
} from "@/lib/fechas";
import { puedeEliminarEventos, puedeGestionarVisitas } from "@/lib/tecnico/roles";
import {
  validarCedula,
  validarComentario,
  validarCorreo,
  validarFirma,
  validarNombreRecibe,
  validarTelefono,
} from "@/lib/validaciones";
import {
  conflictosEvento,
  describirCruce,
  planDesbloquearDia,
  esGarantia,
  interpretarEvento,
  interpretarProximaVisita,
  interpretarReprogramacion,
  otraVisitaEnCurso,
  puedeReprogramar,
  pasoVisita,
  urlDocumentoValida,
  vacio,
  type Visita,
} from "@/lib/visitas";

export type ResultadoAccion =
  | { ok: true; mensaje: string; calidad?: boolean; id?: number }
  | { ok: false; error: string; cruces?: string[]; transitorio?: boolean };

const ERROR_CONEXION =
  "No pudimos guardar el cambio. Revisa tu conexión e intenta de nuevo.";

function falloRed(): ResultadoAccion {
  return { ok: false, error: ERROR_CONEXION, transitorio: true };
}

function responderTecnico(tecnico: Tecnico | string): ResultadoAccion | null {
  if (typeof tecnico !== "string") return null;
  return { ok: false, error: tecnico, transitorio: tecnico === ERROR_CONEXION };
}

function refrescar() {
  revalidatePath("/", "layout");
}

async function tecnicoQueGestiona(): Promise<Tecnico | string> {
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado === "sin_sesion") return "Tu sesión terminó. Vuelve a iniciar sesión.";
  if (sesion.estado === "error") return ERROR_CONEXION;
  if (sesion.estado === "sin_perfil") return "Tu usuario no tiene un perfil de técnico.";
  if (sesion.estado === "sin_permiso" || !puedeGestionarVisitas(sesion.tecnico.rol)) {
    return "Tu rol no permite registrar avances de visitas.";
  }
  return sesion.tecnico;
}

/** Carga la visita del técnico y calcula su paso actual. */
async function visitaDelTecnico(
  visitaId: number,
  tecnico: Tecnico,
): Promise<{ visita: Visita; paso: ReturnType<typeof pasoVisita> } | string> {
  if (!Number.isSafeInteger(visitaId) || visitaId <= 0) return "La visita no existe.";
  const [unaVisita, agenda] = await Promise.all([
    obtenerVisita(visitaId, tecnico.id),
    listarAgenda(tecnico.id),
  ]);
  if (unaVisita.error !== null || agenda.error !== null) return ERROR_CONEXION;
  const visita = unaVisita.datos;
  if (!visita || visita.personal) return "La visita no existe o no está asignada a ti.";
  const paso = pasoVisita(visita, {
    ahora: ahoraBogota(),
    otraEnCurso: otraVisitaEnCurso(agenda.datos, visita.id),
  });
  return { visita, paso };
}

/* ---------------- Iniciar ---------------- */

export async function iniciarVisita(visitaId: number): Promise<ResultadoAccion> {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return responderTecnico(tecnico) ?? falloRed();
  const cargada = await visitaDelTecnico(visitaId, tecnico);
  if (typeof cargada === "string") return { ok: false, error: cargada, transitorio: cargada === ERROR_CONEXION };
  if (cargada.paso !== "iniciar") {
    if (cargada.visita.ocurriendo && !vacio(cargada.visita.fecha_hora_inicio_real)) {
      return { ok: true, mensaje: "Iniciaste el servicio." };
    }
    return { ok: false, error: "Esta visita no se puede iniciar ahora." };
  }

  const ahora = ahoraBogota();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .update({
      fecha_hora_inicio_real: aTextoBase(ahora),
      ocurriendo: true,
      modified_by: tecnico.id,
    })
    .eq("id", visitaId)
    .eq("tecnico_id", tecnico.id)
    .select("id");
  if (error || !data?.length) return falloRed();

  refrescar();
  return { ok: true, mensaje: "Iniciaste el servicio." };
}

/* ---------------- Diagnóstico y trabajo realizado ---------------- */

export type TipoComentario = "diagnostico_servicio" | "trabajo_realizado_servicio";

export async function guardarComentario(entrada: {
  visitaId: number;
  tipo: TipoComentario;
  contenido: string;
  documentos: string[];
}): Promise<ResultadoAccion> {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return responderTecnico(tecnico) ?? falloRed();

  if (
    entrada.tipo !== "diagnostico_servicio" &&
    entrada.tipo !== "trabajo_realizado_servicio"
  ) {
    return { ok: false, error: "Tipo de comentario no válido." };
  }
  const errorTexto = validarComentario(entrada.contenido ?? "");
  if (errorTexto) return { ok: false, error: errorTexto };

  const cargada = await visitaDelTecnico(entrada.visitaId, tecnico);
  if (typeof cargada === "string") return { ok: false, error: cargada, transitorio: cargada === ERROR_CONEXION };
  const { visita, paso } = cargada;
  const pasoEsperado = entrada.tipo === "diagnostico_servicio" ? "diagnostico" : "trabajo";
  if (paso !== pasoEsperado || visita.servicio_id === null) {
    return { ok: false, error: "Este paso ya se registró o todavía no corresponde." };
  }

  const documentos = Array.isArray(entrada.documentos) ? entrada.documentos : [];
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (
    documentos.length > 30 ||
    documentos.some(
      (url) => typeof url !== "string" || !urlDocumentoValida(url, base, visita.consecutivo ?? ""),
    )
  ) {
    return { ok: false, error: "Alguno de los archivos adjuntos no es válido." };
  }

  const supabase = await createClient();
  // La vista une un solo comentario de cada tipo por visita: no se duplica.
  const { data: existente, error: errorExistente } = await supabase
    .from("Comentarios")
    .select("id, contenido, documentos")
    .eq("visita_id", visita.id)
    .eq("tipo", entrada.tipo)
    .limit(1);
  if (errorExistente) return falloRed();
  if (existente?.length) {
    const previo = existente[0] as { contenido: string | null; documentos: string[] | null };
    const docs = Array.isArray(previo.documentos) ? previo.documentos : [];
    const mismos =
      (previo.contenido ?? "").trim() === entrada.contenido.trim() &&
      docs.length === documentos.length &&
      docs.every((url, i) => url === documentos[i]);
    if (mismos) {
      refrescar();
      if (entrada.tipo === "diagnostico_servicio") {
        return {
          ok: true,
          mensaje: "Guardaste el diagnóstico.",
          calidad: esGarantia(visita.tipo_de_servicio),
        };
      }
      return { ok: true, mensaje: "Guardaste el trabajo realizado." };
    }
    return { ok: false, error: "Este paso ya se registró." };
  }

  const { data, error } = await supabase
    .from("Comentarios")
    .insert({
      servicio_id: visita.servicio_id,
      contenido: entrada.contenido.trim(),
      documentos,
      visita_id: visita.id,
      tipo: entrada.tipo,
      usuario_id: tecnico.id,
      created_at: aTextoBase(ahoraBogota()),
    })
    .select("id");
  if (error || !data?.length) return falloRed();

  refrescar();
  if (entrada.tipo === "diagnostico_servicio") {
    return {
      ok: true,
      mensaje: "Guardaste el diagnóstico.",
      calidad: esGarantia(visita.tipo_de_servicio),
    };
  }
  return { ok: true, mensaje: "Guardaste el trabajo realizado." };
}

/* ---------------- Conceptos de calidad (garantías) ---------------- */

async function visitaDeGarantiaEnCurso(visitaId: number) {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return tecnico;
  const cargada = await visitaDelTecnico(visitaId, tecnico);
  if (typeof cargada === "string") return cargada;
  const { visita } = cargada;
  if (
    !visita.ocurriendo ||
    visita.servicio_id === null ||
    !esGarantia(visita.tipo_de_servicio)
  ) {
    return "Los conceptos de calidad solo se registran en garantías en curso.";
  }
  return { tecnico, visita };
}

export async function agregarDefecto(
  visitaId: number,
  defectoId: number,
): Promise<ResultadoAccion> {
  const contexto = await visitaDeGarantiaEnCurso(visitaId);
  if (typeof contexto === "string") return { ok: false, error: contexto, transitorio: contexto === ERROR_CONEXION };
  const { tecnico, visita } = contexto;
  if (!Number.isSafeInteger(defectoId) || defectoId <= 0) {
    return { ok: false, error: "Elige un defecto." };
  }

  const supabase = await createClient();
  const [{ data: defecto }, { data: repetido, error: errorRepetido }] = await Promise.all([
    supabase.from("Defectos").select("id").eq("id", defectoId).maybeSingle(),
    supabase
      .from("Servicios_Defectos")
      .select("id")
      .eq("servicio_id", visita.servicio_id!)
      .eq("visita_id", visita.id)
      .eq("defecto_id", defectoId)
      .limit(1),
  ]);
  if (errorRepetido) return falloRed();
  if (!defecto) return { ok: false, error: "El defecto no existe." };
  if (repetido?.length) return { ok: true, mensaje: "Agregaste el defecto." };

  const { error } = await supabase.from("Servicios_Defectos").insert({
    servicio_id: visita.servicio_id,
    tecnico_id: tecnico.id,
    defecto_id: defectoId,
    visita_id: visita.id,
  });
  if (error) return { ok: false, error: "No se pudo guardar el defecto.", transitorio: true };

  refrescar();
  return { ok: true, mensaje: "Agregaste el defecto." };
}

export async function quitarDefecto(
  visitaId: number,
  defectoId: number,
): Promise<ResultadoAccion> {
  const contexto = await visitaDeGarantiaEnCurso(visitaId);
  if (typeof contexto === "string") return { ok: false, error: contexto, transitorio: contexto === ERROR_CONEXION };
  const { visita } = contexto;

  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios_Defectos")
    .delete()
    .eq("defecto_id", defectoId)
    .eq("servicio_id", visita.servicio_id!)
    .eq("visita_id", visita.id);
  if (error) return falloRed();

  refrescar();
  return { ok: true, mensaje: "Quitaste el defecto." };
}

/* ---------------- Finalizar (Habeas Data + datos de quien recibe + firma) ---------------- */

export async function finalizarVisita(entrada: {
  visitaId: number;
  entregaParcial: boolean | null;
  nombre: string;
  cedula: string;
  correo: string;
  telefono: string;
  firmaBase64: string;
  proximaFecha?: string | null;
  proximaHoraInicio?: number;
  proximaMinutoInicio?: number;
  proximaHoraFin?: number;
  proximaMinutoFin?: number;
}): Promise<ResultadoAccion> {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return responderTecnico(tecnico) ?? falloRed();

  if (typeof entrada.entregaParcial !== "boolean") {
    return {
      ok: false,
      error: "Indica si se terminó todo o si quedaron pendientes que requieran otra visita.",
    };
  }
  const errorDatos =
    validarNombreRecibe(entrada.nombre ?? "") ??
    validarCedula(entrada.cedula ?? "") ??
    validarCorreo(entrada.correo ?? "") ??
    validarTelefono(entrada.telefono ?? "") ??
    validarFirma(entrada.firmaBase64 ?? "");
  if (errorDatos) return { ok: false, error: errorDatos };

  const cargada = await visitaDelTecnico(entrada.visitaId, tecnico);
  if (typeof cargada === "string") return { ok: false, error: cargada, transitorio: cargada === ERROR_CONEXION };
  const { visita, paso } = cargada;
  const yaCerrada = !visita.estado && !visita.ocurriendo && !vacio(visita.fecha_hora_fin_real);
  if ((paso !== "finalizar" || visita.servicio_id === null) && !yaCerrada) {
    return { ok: false, error: "La visita todavía no se puede finalizar." };
  }
  if (visita.servicio_id === null) {
    return { ok: false, error: "La visita todavía no se puede finalizar." };
  }

  const ahora = ahoraBogota();
  const proxima =
    entrada.entregaParcial === true
      ? interpretarProximaVisita(
          {
            fecha: entrada.proximaFecha ?? "",
            horaInicio: entrada.proximaHoraInicio,
            minutoInicio: entrada.proximaMinutoInicio,
            horaFin: entrada.proximaHoraFin,
            minutoFin: entrada.proximaMinutoFin,
          },
          yaCerrada ? { fecha_hora_inicio: null, fecha_hora_fin: null } : visita,
          yaCerrada ? Number.NEGATIVE_INFINITY : ahora,
        )
      : { ok: true as const, agendada: false as const };
  if (!proxima.ok) return proxima;

  if (yaCerrada) {
    if (!proxima.agendada) return { ok: true, mensaje: "Finalizaste la visita." };
    return agendarProximaTrasCierre(tecnico, visita, proxima.inicio, proxima.fin, proxima.contenido, ahora);
  }

  if (proxima.agendada) {
    const conflicto = await conflictoProximaVisita(tecnico.id, visita.id, proxima.inicio, proxima.fin);
    if (conflicto) return conflicto;
  }

  const supabase = await createClient();
  // Si un intento anterior guardó la firma pero no cerró la visita, no se
  // inserta otra (la vista uniría dos firmas a la misma visita).
  const { data: firmaPrevia, error: errorPrevia } = await supabase
    .from("firmas_digitales")
    .select("id")
    .eq("visita_id", visita.id)
    .limit(1);
  if (errorPrevia) return falloRed();

  if (!firmaPrevia?.length) {
    const { error: errorFirma } = await supabase.from("firmas_digitales").insert({
      firma_base64: entrada.firmaBase64,
      nombre: entrada.nombre.trim(),
      cedula: entrada.cedula.trim(),
      correo: entrada.correo.trim(),
      telefono: entrada.telefono.trim(),
      servicio: visita.servicio_id,
      visita_id: visita.id,
    });
    if (errorFirma) return { ok: false, error: "No se pudo guardar la firma.", transitorio: true };
  }

  const { data, error } = await supabase
    .from("Visitas")
    .update({
      estado: false,
      reagendado: false,
      fecha_hora_fin_real: aTextoBase(ahora),
      ocurriendo: false,
      entrega_parcial: entrada.entregaParcial,
    })
    .eq("servicio_id", visita.servicio_id)
    .eq("id", visita.id)
    .eq("tecnico_id", tecnico.id)
    .select("id");
  if (error || !data?.length) {
    return {
      ok: false,
      error: "Ocurrió un error al cerrar la visita. Intenta de nuevo.",
      transitorio: true,
    };
  }

  if (!proxima.agendada) {
    refrescar();
    return { ok: true, mensaje: "Finalizaste la visita." };
  }
  return agendarProximaTrasCierre(tecnico, visita, proxima.inicio, proxima.fin, proxima.contenido, ahora);
}

async function conflictoProximaVisita(
  tecnicoId: number,
  visitaId: number,
  inicio: number,
  fin: number,
  ignorarId?: number,
): Promise<ResultadoAccion | null> {
  const abiertas = await listarVisitasAbiertas(tecnicoId);
  if (abiertas.error !== null) return falloRed();
  const cruces = conflictosEvento(
    { recurrente: false, inicio, fin, dias: [] },
    abiertas.datos.filter((v) => v.id !== visitaId && v.id !== ignorarId),
  );
  if (cruces.length === 0) return null;
  return {
    ok: false,
    error: "No se puede agendar la próxima visita en esa franja porque se cruza con estos eventos de tu agenda:",
    cruces: cruces.map(describirCruce),
  };
}

/**
 * Tras cerrar con pendientes: comentario del mismo tipo que la reprogramación y
 * visita nueva como `crearVisitaNueva`. Reintentar no duplica. La visita cerrada
 * conserva la firma y `reagendado = false`.
 */
async function agendarProximaTrasCierre(
  tecnico: Tecnico,
  visita: Visita,
  inicio: number,
  fin: number,
  contenido: string,
  ahora: number,
): Promise<ResultadoAccion> {
  const servicioId = visita.servicio_id!;
  const ya = await buscarVisitaNueva(servicioId, tecnico.id, visita.id, inicio, fin);
  if (ya === "error") return falloRed();
  if (ya !== null) {
    refrescar();
    return { ok: true, mensaje: "Finalizaste la visita. La próxima quedó agendada.", id: ya };
  }

  const conflicto = await conflictoProximaVisita(tecnico.id, visita.id, inicio, fin);
  if (conflicto) return conflicto;

  const supabase = await createClient();
  const { data: repetido, error: errorRepetido } = await supabase
    .from("Comentarios")
    .select("id")
    .eq("visita_id", visita.id)
    .eq("tipo", "motivo_cancelacion_visita")
    .eq("contenido", contenido)
    .limit(1);
  if (errorRepetido) return falloRed();
  if (!repetido?.length) {
    const { data: comentario, error: errorComentario } = await supabase
      .from("Comentarios")
      .insert({
        servicio_id: servicioId,
        contenido,
        documentos: [],
        visita_id: visita.id,
        tipo: "motivo_cancelacion_visita",
        usuario_id: tecnico.id,
        created_at: aTextoBase(ahora),
      })
      .select("id");
    if (errorComentario || !comentario?.length) return falloRed();
  }

  const creada = await crearVisitaNueva(tecnico, servicioId, visita.id, inicio, fin, {
    ok: "Finalizaste la visita. La próxima quedó agendada.",
    error: "Se cerró la visita, pero no se pudo crear la próxima. Se reintentará al sincronizar.",
  });
  return creada;
}

/* ---------------- Eventos personales ---------------- */

export async function crearEvento(entrada: {
  nombre: string;
  recurrente: boolean;
  fechaInicio: string;
  fechaFin: string | null;
  horaInicio: number;
  minutoInicio: number;
  horaFin: number;
  minutoFin: number;
  dias: string[];
}): Promise<ResultadoAccion> {
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado === "error") return falloRed();
  if (sesion.estado !== "ok") return { ok: false, error: "No tienes acceso a la agenda." };
  const tecnico = sesion.tecnico;

  const interpretado = interpretarEvento(entrada);
  if (!interpretado.ok) return interpretado;

  const abiertas = await listarVisitasAbiertas(tecnico.id);
  if (abiertas.error !== null) return falloRed();
  const cruces = conflictosEvento(
    {
      recurrente: interpretado.recurrente,
      inicio: interpretado.inicio,
      fin: interpretado.fin,
      dias: interpretado.dias,
    },
    abiertas.datos,
  );
  if (cruces.length > 0) {
    return {
      ok: false,
      error: "No se puede crear el evento porque se cruza con estos eventos de tu agenda:",
      cruces: cruces.map(describirCruce),
    };
  }

  const supabase = await createClient();
  const inicioTexto = aTextoBase(interpretado.inicio);
  const finTexto = aTextoBase(interpretado.fin);
  const { data: ya, error: errorYa } = await supabase
    .from("Visitas")
    .select("id")
    .eq("tecnico_id", tecnico.id)
    .eq("personal", true)
    .eq("estado", true)
    .eq("nombre", interpretado.nombre)
    .eq("fecha_hora_inicio", inicioTexto)
    .eq("fecha_hora_fin", finTexto)
    .limit(1);
  if (errorYa) return falloRed();
  if (ya?.length) {
    return {
      ok: true,
      mensaje: "Creaste el evento y se bloqueó ese espacio en tu agenda.",
      id: Number(ya[0].id),
    };
  }

  const { data, error } = await supabase
    .from("Visitas")
    .insert({
      tecnico_id: tecnico.id,
      estado: true,
      recurrente: interpretado.recurrente,
      ...(interpretado.recurrente ? { dia_recurrente: interpretado.dias } : {}),
      nombre: interpretado.nombre,
      reagendado: false,
      personal: true,
      fecha_hora_inicio: inicioTexto,
      fecha_hora_fin: finTexto,
      ocurriendo: false,
      modified_by: tecnico.id,
    })
    .select("id");
  if (error || !data?.length) {
    return { ok: false, error: "No se pudo crear el evento en la base de datos.", transitorio: true };
  }

  refrescar();
  return {
    ok: true,
    mensaje: "Creaste el evento y se bloqueó ese espacio en tu agenda.",
    id: Number(data[0].id),
  };
}

export async function eliminarEvento(visitaId: number, fecha: string | null = null): Promise<ResultadoAccion> {
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado === "error") return falloRed();
  if (sesion.estado !== "ok" || !puedeEliminarEventos(sesion.tecnico.rol)) {
    return { ok: false, error: "Tu rol no permite eliminar eventos." };
  }
  const tecnico = sesion.tecnico;
  const resultado = await obtenerVisita(visitaId, tecnico.id);
  if (resultado.error !== null) return falloRed();
  if (!resultado.datos?.personal) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("Visitas")
      .select("id, personal")
      .eq("id", visitaId)
      .eq("tecnico_id", tecnico.id)
      .maybeSingle();
    if (error) return falloRed();
    if (!data) return { ok: true, mensaje: "Eliminaste el evento de tu agenda." };
    if (!data.personal) return { ok: false, error: "Solo puedes eliminar tus eventos personales." };
  }

  if (typeof fecha === "string" && fecha !== "") {
    return desbloquearDiaDeSerie(visitaId, fecha, tecnico.id);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .delete()
    .eq("id", visitaId)
    .eq("tecnico_id", tecnico.id)
    .eq("personal", true)
    .select("id");
  if (error) return { ok: false, error: "No se pudo eliminar el evento.", transitorio: true };
  if (!data?.length) return { ok: true, mensaje: "Eliminaste el evento de tu agenda." };

  refrescar();
  return { ok: true, mensaje: "Eliminaste el evento de tu agenda." };
}


type FilaEvento = {
  id: number;
  tecnico_id: number;
  servicio_id: number | null;
  estado: boolean;
  recurrente: boolean;
  dia_recurrente: string[] | null;
  nombre: string;
  reagendado: boolean;
  personal: boolean;
  fecha_hora_inicio: string | null;
  fecha_hora_fin: string | null;
  ocurriendo: boolean;
  entrega_parcial: boolean;
};

const COLUMNAS_EVENTO =
  "id, tecnico_id, servicio_id, estado, recurrente, dia_recurrente, nombre, reagendado, personal, fecha_hora_inicio, fecha_hora_fin, ocurriendo, entrega_parcial";

/** Compara dos marcas de la base ignorando el formato ("T" o espacio, fracción de segundo). */
function mismaMarca(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return a === b;
  const n = (t: string) => t.trim().replace(" ", "T").slice(0, 19);
  return n(a) === n(b);
}

function mismaHora(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const h = (t: string) => t.trim().replace(" ", "T").slice(11, 16);
  return h(a) === h(b);
}

function mismosDias(a: string[] | null, b: string[] | null): boolean {
  return (a ?? []).map(String).sort().join(",") === (b ?? []).map(String).sort().join(",");
}

/**
 * Libera solo "fecha" de un evento personal recurrente. La serie es una sola
 * fila (rango + días de la semana), así que se parte en dos rangos: lo anterior
 * queda en la misma fila y lo posterior pasa a una fila nueva igual. Si el día
 * era el primero o el último, solo se acorta el rango; si era el único, se borra.
 * Devuelve en "id" el id del tramo posterior cuando hay uno (para que el
 * dispositivo, sin conexión, pueda ubicar ese tramo después).
 */
async function desbloquearDiaDeSerie(
  visitaId: number,
  fecha: string,
  tecnicoId: number,
): Promise<ResultadoAccion> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { ok: false, error: "La fecha no es válida." };
  const supabase = await createClient();
  const { data: fila, error: errorFila } = await supabase
    .from("Visitas")
    .select(COLUMNAS_EVENTO)
    .eq("id", visitaId)
    .eq("tecnico_id", tecnicoId)
    .maybeSingle<FilaEvento>();
  if (errorFila) return falloRed();
  if (!fila) return { ok: true, mensaje: "Ese día ya estaba desbloqueado." };
  if (!fila.personal) return { ok: false, error: "Solo puedes eliminar tus eventos personales." };

  const plan = planDesbloquearDia(fila, fecha);
  const mensajeDia = "Desbloqueaste ese día. El resto de la serie sigue bloqueado.";

  if (plan.tipo === "borrar_todo") {
    const { error } = await supabase
      .from("Visitas")
      .delete()
      .eq("id", visitaId)
      .eq("tecnico_id", tecnicoId)
      .eq("personal", true);
    if (error) return { ok: false, error: "No se pudo eliminar el evento.", transitorio: true };
    refrescar();
    return { ok: true, mensaje: "Eliminaste el evento de tu agenda." };
  }

  if (plan.tipo === "ya_libre" || plan.tipo === "borrar") {
    if (plan.tipo === "borrar") {
      const { error } = await supabase
        .from("Visitas")
        .delete()
        .eq("id", visitaId)
        .eq("tecnico_id", tecnicoId)
        .eq("personal", true);
      if (error) return { ok: false, error: "No se pudo desbloquear el día.", transitorio: true };
    }
    // Reintento: si la serie se partió antes, devuelve el tramo posterior.
    const idPosterior = await buscarTramoPosterior(tecnicoId, fila, fecha);
    refrescar();
    return { ok: true, mensaje: mensajeDia, ...(idPosterior ? { id: idPosterior } : {}) };
  }

  if (plan.tipo === "acortar") {
    const { error } = await supabase
      .from("Visitas")
      .update({ fecha_hora_inicio: plan.tramo.inicio, fecha_hora_fin: plan.tramo.fin, modified_by: tecnicoId })
      .eq("id", visitaId)
      .eq("tecnico_id", tecnicoId)
      .eq("personal", true);
    if (error) return { ok: false, error: "No se pudo desbloquear el día.", transitorio: true };
    refrescar();
    return { ok: true, mensaje: mensajeDia };
  }

  // plan.tipo === "partir": primero se crea el tramo posterior (si no quedó de un
  // intento anterior) y después se acorta la fila original, para no perder la serie.
  let idPosterior = await buscarTramo(tecnicoId, fila, plan.despues);
  if (!idPosterior) {
    const { data: creado, error: errorCrear } = await supabase
      .from("Visitas")
      .insert({
        tecnico_id: tecnicoId,
        servicio_id: null,
        estado: fila.estado,
        recurrente: true,
        dia_recurrente: fila.dia_recurrente,
        nombre: fila.nombre,
        reagendado: false,
        personal: true,
        fecha_hora_inicio: plan.despues.inicio,
        fecha_hora_fin: plan.despues.fin,
        ocurriendo: false,
        entrega_parcial: false,
        modified_by: tecnicoId,
      })
      .select("id");
    if (errorCrear || !creado?.length) {
      return { ok: false, error: "No se pudo desbloquear el día.", transitorio: true };
    }
    idPosterior = Number(creado[0].id);
  }
  const { error: errorCortar } = await supabase
    .from("Visitas")
    .update({ fecha_hora_fin: plan.antes.fin, modified_by: tecnicoId })
    .eq("id", visitaId)
    .eq("tecnico_id", tecnicoId)
    .eq("personal", true);
  if (errorCortar) return { ok: false, error: "No se pudo desbloquear el día.", transitorio: true };
  refrescar();
  return { ok: true, mensaje: mensajeDia, id: idPosterior };
}

async function filasSerie(tecnicoId: number, fila: FilaEvento): Promise<FilaEvento[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("Visitas")
    .select(COLUMNAS_EVENTO)
    .eq("tecnico_id", tecnicoId)
    .eq("personal", true)
    .eq("recurrente", true)
    .eq("nombre", fila.nombre)
    .returns<FilaEvento[]>();
  return (data ?? []).filter(
    (f) =>
      f.id !== fila.id &&
      mismosDias(f.dia_recurrente, fila.dia_recurrente) &&
      mismaHora(f.fecha_hora_inicio, fila.fecha_hora_inicio) &&
      mismaHora(f.fecha_hora_fin, fila.fecha_hora_fin),
  );
}

async function buscarTramo(tecnicoId: number, fila: FilaEvento, tramo: { inicio: string; fin: string }) {
  const filas = await filasSerie(tecnicoId, fila);
  const igual = filas.find(
    (f) => mismaMarca(f.fecha_hora_inicio, tramo.inicio) && mismaMarca(f.fecha_hora_fin, tramo.fin),
  );
  return igual ? Number(igual.id) : null;
}

/** Tramo de la misma serie que empieza después de "fecha" (para reintentos). */
async function buscarTramoPosterior(tecnicoId: number, fila: FilaEvento, fecha: string) {
  const filas = await filasSerie(tecnicoId, fila);
  const despues = filas
    .filter((f) => (f.fecha_hora_inicio ?? "").slice(0, 10) > fecha)
    .sort((a, b) => (a.fecha_hora_inicio ?? "").localeCompare(b.fecha_hora_inicio ?? ""));
  return despues.length ? Number(despues[0].id) : null;
}

/* ---------------- Reprogramar visita ---------------- */

const MENSAJE_REPROGRAMADA = "Reprogramaste la visita. Ya quedó con la nueva fecha en tu agenda.";

/**
 * "Cancelar visita" del detalle del servicio en FlutterFlow, con la nueva fecha
 * acordada con el cliente. Escribe lo mismo que la app vieja, en el mismo orden:
 *  1. INSERT Comentarios (tipo 'motivo_cancelacion_visita', visita_id = la visita cancelada).
 *  2. UPDATE Visitas SET reagendado = true, estado = false, ocurriendo = false,
 *     fecha_hora_inicio_real = fecha_hora_fin_real = ahora, modified_by = yo.
 *  3. INSERT Visitas (nombre 'servicio', estado = true, mismo técnico y servicio, nueva franja).
 * Se puede repetir sin duplicar: si ya quedó hecho, devuelve la visita nueva.
 */
export async function reprogramarVisita(entrada: {
  visitaId: number;
  motivo: string;
  observacion: string;
  fecha: string;
  horaInicio: number;
  minutoInicio: number;
  horaFin: number;
  minutoFin: number;
}): Promise<ResultadoAccion> {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return responderTecnico(tecnico) ?? falloRed();
  const visitaId = entrada.visitaId;
  if (!Number.isSafeInteger(visitaId) || visitaId <= 0) return { ok: false, error: "La visita no existe." };

  const unaVisita = await obtenerVisita(visitaId, tecnico.id);
  if (unaVisita.error !== null) return falloRed();
  const visita = unaVisita.datos;
  if (!visita || visita.personal || visita.servicio_id === null) {
    return { ok: false, error: "La visita no existe o no está asignada a ti." };
  }

  const ahora = ahoraBogota();
  const supabase = await createClient();

  // ¿Ya se hizo (reintento de la cola sin conexión)?
  if (!visita.estado) {
    if (!visita.reagendado) return { ok: false, error: "Esta visita ya terminó; no se puede reprogramar." };
    const interpretadoPrevio = interpretarReprogramacion(entrada, { fecha_hora_inicio: null, fecha_hora_fin: null }, Number.NEGATIVE_INFINITY);
    if (!interpretadoPrevio.ok) return interpretadoPrevio;
    const nueva = await buscarVisitaNueva(visita.servicio_id, tecnico.id, visitaId, interpretadoPrevio.inicio, interpretadoPrevio.fin);
    if (nueva === "error") return falloRed();
    if (nueva !== null) {
      refrescar();
      return { ok: true, mensaje: MENSAJE_REPROGRAMADA, id: nueva };
    }
    const { data: propio, error: errorPropio } = await supabase
      .from("Comentarios")
      .select("id")
      .eq("visita_id", visitaId)
      .eq("tipo", "motivo_cancelacion_visita")
      .eq("usuario_id", tecnico.id)
      .eq("contenido", interpretadoPrevio.contenido)
      .limit(1);
    if (errorPropio) return falloRed();
    if (!propio?.length) return { ok: false, error: "Esta visita ya fue cancelada desde coordinación." };
    return crearVisitaNueva(tecnico, visita.servicio_id, visitaId, interpretadoPrevio.inicio, interpretadoPrevio.fin);
  }

  if (!puedeReprogramar(visita)) {
    return { ok: false, error: "Solo puedes reprogramar una visita que todavía no has iniciado." };
  }
  const interpretado = interpretarReprogramacion(entrada, visita, ahora);
  if (!interpretado.ok) return interpretado;

  const abiertas = await listarVisitasAbiertas(tecnico.id);
  if (abiertas.error !== null) return falloRed();
  const cruces = conflictosEvento(
    { recurrente: false, inicio: interpretado.inicio, fin: interpretado.fin, dias: [] },
    abiertas.datos.filter((v) => v.id !== visitaId),
  );
  if (cruces.length > 0) {
    return {
      ok: false,
      error: "No se puede reprogramar en esa franja porque se cruza con estos eventos de tu agenda:",
      cruces: cruces.map(describirCruce),
    };
  }

  // 1. Motivo (sale en Observaciones como "Cancelación de visita").
  const { data: repetido, error: errorRepetido } = await supabase
    .from("Comentarios")
    .select("id")
    .eq("visita_id", visitaId)
    .eq("tipo", "motivo_cancelacion_visita")
    .eq("contenido", interpretado.contenido)
    .limit(1);
  if (errorRepetido) return falloRed();
  if (!repetido?.length) {
    const { data: comentario, error: errorComentario } = await supabase
      .from("Comentarios")
      .insert({
        servicio_id: visita.servicio_id,
        contenido: interpretado.contenido,
        documentos: [],
        visita_id: visitaId,
        tipo: "motivo_cancelacion_visita",
        usuario_id: tecnico.id,
        created_at: aTextoBase(ahora),
      })
      .select("id");
    if (errorComentario || !comentario?.length) return falloRed();
  }

  // 2. La visita actual queda cancelada (reagendado), igual que FlutterFlow.
  const ahoraTexto = aTextoBase(ahora);
  const { data: cancelada, error: errorCancelar } = await supabase
    .from("Visitas")
    .update({
      reagendado: true,
      estado: false,
      ocurriendo: false,
      fecha_hora_inicio_real: ahoraTexto,
      fecha_hora_fin_real: ahoraTexto,
      modified_by: tecnico.id,
    })
    .eq("id", visitaId)
    .eq("tecnico_id", tecnico.id)
    .eq("estado", true)
    .is("fecha_hora_inicio_real", null)
    .select("id");
  if (errorCancelar) return falloRed();
  if (!cancelada?.length) {
    return { ok: false, error: "La visita cambió mientras la reprogramabas. Recarga e intenta de nuevo.", transitorio: false };
  }

  // 3. Visita nueva con la fecha acordada.
  return crearVisitaNueva(tecnico, visita.servicio_id, visitaId, interpretado.inicio, interpretado.fin);
}

async function buscarVisitaNueva(
  servicioId: number,
  tecnicoId: number,
  despuesDe: number,
  inicio: number,
  fin: number,
): Promise<number | null | "error"> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .select("id")
    .eq("servicio_id", servicioId)
    .eq("tecnico_id", tecnicoId)
    .eq("personal", false)
    .eq("fecha_hora_inicio", aTextoBase(inicio))
    .eq("fecha_hora_fin", aTextoBase(fin))
    .gt("id", despuesDe)
    .order("id", { ascending: false })
    .limit(1);
  if (error) return "error";
  return data?.length ? Number(data[0].id) : null;
}

async function crearVisitaNueva(
  tecnico: Tecnico,
  servicioId: number,
  visitaAnterior: number,
  inicio: number,
  fin: number,
  mensajes: { ok: string; error: string } = {
    ok: MENSAJE_REPROGRAMADA,
    error: "Se canceló la visita, pero no se pudo crear la nueva. Se reintentará al sincronizar.",
  },
): Promise<ResultadoAccion> {
  const ya = await buscarVisitaNueva(servicioId, tecnico.id, visitaAnterior, inicio, fin);
  if (ya === "error") return falloRed();
  if (ya !== null) {
    refrescar();
    return { ok: true, mensaje: mensajes.ok, id: ya };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .insert({
      tecnico_id: tecnico.id,
      servicio_id: servicioId,
      estado: true,
      recurrente: false,
      nombre: "servicio",
      reagendado: false,
      personal: false,
      fecha_hora_inicio: aTextoBase(inicio),
      fecha_hora_fin: aTextoBase(fin),
      ocurriendo: false,
      modified_by: tecnico.id,
      entrega_parcial: false,
    })
    .select("id");
  if (error || !data?.length) {
    return {
      ok: false,
      error: mensajes.error,
      transitorio: true,
    };
  }
  refrescar();
  return { ok: true, mensaje: mensajes.ok, id: Number(data[0].id) };
}

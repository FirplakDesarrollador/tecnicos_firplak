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
  aMarca,
  aTextoBase,
  ahoraBogota,
  formatearFecha,
  formatearHora,
  leerFechaISO,
} from "@/lib/fechas";
import { puedeEliminarEventos, puedeGestionarVisitas } from "@/lib/tecnico/roles";
import {
  validarCedula,
  validarComentario,
  validarCorreo,
  validarFirma,
  validarNombreEvento,
  validarNombreRecibe,
  validarTelefono,
} from "@/lib/validaciones";
import {
  DIAS_SEMANA,
  HORAS_EVENTO,
  MINUTOS_EVENTO,
  conflictosEvento,
  esGarantia,
  otraVisitaEnCurso,
  pasoVisita,
  urlDocumentoValida,
  type Visita,
} from "@/lib/visitas";

export type ResultadoAccion =
  | { ok: true; mensaje: string; calidad?: boolean }
  | { ok: false; error: string; cruces?: string[] };

const ERROR_CONEXION =
  "No pudimos guardar el cambio. Revisa tu conexión e intenta de nuevo.";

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
  if (typeof tecnico === "string") return { ok: false, error: tecnico };
  const cargada = await visitaDelTecnico(visitaId, tecnico);
  if (typeof cargada === "string") return { ok: false, error: cargada };
  if (cargada.paso !== "iniciar") {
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
  if (error || !data?.length) return { ok: false, error: ERROR_CONEXION };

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
  if (typeof tecnico === "string") return { ok: false, error: tecnico };

  if (
    entrada.tipo !== "diagnostico_servicio" &&
    entrada.tipo !== "trabajo_realizado_servicio"
  ) {
    return { ok: false, error: "Tipo de comentario no válido." };
  }
  const errorTexto = validarComentario(entrada.contenido ?? "");
  if (errorTexto) return { ok: false, error: errorTexto };

  const cargada = await visitaDelTecnico(entrada.visitaId, tecnico);
  if (typeof cargada === "string") return { ok: false, error: cargada };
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
    .select("id")
    .eq("visita_id", visita.id)
    .eq("tipo", entrada.tipo)
    .limit(1);
  if (errorExistente) return { ok: false, error: ERROR_CONEXION };
  if (existente?.length) {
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
  if (error || !data?.length) return { ok: false, error: ERROR_CONEXION };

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
  if (typeof contexto === "string") return { ok: false, error: contexto };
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
  if (errorRepetido) return { ok: false, error: ERROR_CONEXION };
  if (!defecto) return { ok: false, error: "El defecto no existe." };
  if (repetido?.length) return { ok: false, error: "Ese defecto ya está registrado." };

  const { error } = await supabase.from("Servicios_Defectos").insert({
    servicio_id: visita.servicio_id,
    tecnico_id: tecnico.id,
    defecto_id: defectoId,
    visita_id: visita.id,
  });
  if (error) return { ok: false, error: "No se pudo guardar el defecto." };

  refrescar();
  return { ok: true, mensaje: "Agregaste el defecto." };
}

export async function quitarDefecto(
  visitaId: number,
  defectoId: number,
): Promise<ResultadoAccion> {
  const contexto = await visitaDeGarantiaEnCurso(visitaId);
  if (typeof contexto === "string") return { ok: false, error: contexto };
  const { visita } = contexto;

  const supabase = await createClient();
  const { error } = await supabase
    .from("Servicios_Defectos")
    .delete()
    .eq("defecto_id", defectoId)
    .eq("servicio_id", visita.servicio_id!)
    .eq("visita_id", visita.id);
  if (error) return { ok: false, error: ERROR_CONEXION };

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
}): Promise<ResultadoAccion> {
  const tecnico = await tecnicoQueGestiona();
  if (typeof tecnico === "string") return { ok: false, error: tecnico };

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
  if (typeof cargada === "string") return { ok: false, error: cargada };
  const { visita, paso } = cargada;
  if (paso !== "finalizar" || visita.servicio_id === null) {
    return { ok: false, error: "La visita todavía no se puede finalizar." };
  }

  const supabase = await createClient();
  // Si un intento anterior guardó la firma pero no cerró la visita, no se
  // inserta otra (la vista uniría dos firmas a la misma visita).
  const { data: firmaPrevia, error: errorPrevia } = await supabase
    .from("firmas_digitales")
    .select("id")
    .eq("visita_id", visita.id)
    .limit(1);
  if (errorPrevia) return { ok: false, error: ERROR_CONEXION };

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
    if (errorFirma) return { ok: false, error: "No se pudo guardar la firma." };
  }

  const { data, error } = await supabase
    .from("Visitas")
    .update({
      estado: false,
      reagendado: false,
      fecha_hora_fin_real: aTextoBase(ahoraBogota()),
      ocurriendo: false,
      entrega_parcial: entrada.entregaParcial,
    })
    .eq("servicio_id", visita.servicio_id)
    .eq("id", visita.id)
    .eq("tecnico_id", tecnico.id)
    .select("id");
  if (error || !data?.length) {
    return { ok: false, error: "Ocurrió un error al cerrar la visita. Intenta de nuevo." };
  }

  refrescar();
  return { ok: true, mensaje: "Finalizaste la visita." };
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
  if (sesion.estado !== "ok") return { ok: false, error: "No tienes acceso a la agenda." };
  const tecnico = sesion.tecnico;

  const errorNombre = validarNombreEvento(entrada.nombre ?? "");
  if (errorNombre) return { ok: false, error: errorNombre };

  const fecha1 = leerFechaISO(entrada.fechaInicio);
  if (fecha1 === null) return { ok: false, error: "Elige la fecha de inicio del evento." };
  const horaValida = (h: number) => (HORAS_EVENTO as number[]).includes(h);
  const minutoValido = (m: number) => (MINUTOS_EVENTO as readonly number[]).includes(m);
  if (
    !horaValida(entrada.horaInicio) ||
    !horaValida(entrada.horaFin) ||
    !minutoValido(entrada.minutoInicio) ||
    !minutoValido(entrada.minutoFin)
  ) {
    return { ok: false, error: "Elige horas entre las 5:00 y las 21:30." };
  }
  const minutosDia = (h: number, m: number) => h * 60 + m;
  if (
    minutosDia(entrada.horaFin, entrada.minutoFin) <=
    minutosDia(entrada.horaInicio, entrada.minutoInicio)
  ) {
    return { ok: false, error: "La hora de fin debe ser posterior a la de inicio." };
  }

  const diasValidos: string[] = DIAS_SEMANA.map((d) => d.valor);
  const dias = entrada.recurrente
    ? Array.from(new Set((entrada.dias ?? []).filter((d) => diasValidos.includes(d)))).sort()
    : [];
  let fecha2 = fecha1;
  if (entrada.recurrente) {
    if (dias.length === 0) {
      return {
        ok: false,
        error: "Para un evento recurrente, elige los días de la semana en que se repite.",
      };
    }
    const leida = leerFechaISO(entrada.fechaFin);
    if (leida === null || leida <= fecha1) {
      return { ok: false, error: "La fecha final debe ser posterior a la fecha de inicio." };
    }
    fecha2 = leida;
  }

  const hora = (dia: number, h: number, m: number) => dia + (h * 60 + m) * 60_000;
  const inicio = hora(fecha1, entrada.horaInicio, entrada.minutoInicio);
  const fin = hora(fecha2, entrada.horaFin, entrada.minutoFin);

  const abiertas = await listarVisitasAbiertas(tecnico.id);
  if (abiertas.error !== null) return { ok: false, error: ERROR_CONEXION };
  const cruces = conflictosEvento(
    { recurrente: entrada.recurrente, inicio, fin, dias },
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
  const { data, error } = await supabase
    .from("Visitas")
    .insert({
      tecnico_id: tecnico.id,
      estado: true,
      recurrente: entrada.recurrente,
      ...(entrada.recurrente ? { dia_recurrente: dias } : {}),
      nombre: entrada.nombre.trim(),
      reagendado: false,
      personal: true,
      fecha_hora_inicio: aTextoBase(inicio),
      fecha_hora_fin: aTextoBase(fin),
      ocurriendo: false,
      modified_by: tecnico.id,
    })
    .select("id");
  if (error || !data?.length) {
    return { ok: false, error: "No se pudo crear el evento en la base de datos." };
  }

  refrescar();
  return { ok: true, mensaje: "Creaste el evento y se bloqueó ese espacio en tu agenda." };
}

export async function eliminarEvento(visitaId: number): Promise<ResultadoAccion> {
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado !== "ok" || !puedeEliminarEventos(sesion.tecnico.rol)) {
    return { ok: false, error: "Tu rol no permite eliminar eventos." };
  }
  const tecnico = sesion.tecnico;
  const resultado = await obtenerVisita(visitaId, tecnico.id);
  if (resultado.error !== null) return { ok: false, error: ERROR_CONEXION };
  if (!resultado.datos?.personal) {
    return { ok: false, error: "Solo puedes eliminar tus eventos personales." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Visitas")
    .delete()
    .eq("id", visitaId)
    .eq("tecnico_id", tecnico.id)
    .eq("personal", true)
    .select("id");
  if (error || !data?.length) return { ok: false, error: "No se pudo eliminar el evento." };

  refrescar();
  return { ok: true, mensaje: "Eliminaste el evento de tu agenda." };
}

function describirCruce(v: Visita): string {
  const inicio = aMarca(v.fecha_hora_inicio);
  const fin = aMarca(v.fecha_hora_fin);
  const horas =
    inicio !== null && fin !== null ? `${formatearHora(inicio)} a ${formatearHora(fin)}` : "sin hora";
  const fechas =
    inicio === null
      ? ""
      : v.recurrente && fin !== null
        ? `del ${formatearFecha(inicio)} al ${formatearFecha(fin)}`
        : formatearFecha(inicio);
  const nombre = v.personal ? v.nombre : `Visita de servicio${v.nombre ? ` (${v.nombre})` : ""}`;
  return `${nombre}: ${fechas}, ${horas}`;
}

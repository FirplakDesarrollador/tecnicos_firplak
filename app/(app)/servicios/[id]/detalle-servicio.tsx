import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { aMarca, formatearFecha, formatearFechaHora } from "@/lib/fechas";
import type { Usuario } from "@/lib/datos/sesion";
import {
  conEquipo,
  listarAsesoresMac,
  listarComentarios,
  listarProductosYRepuestos,
  listarRelacionados,
  listarTecnicosAgendables,
  listarVisitasServicio,
  obtenerServicio,
} from "@/lib/datos/servicios";
import {
  diaBogota,
  puedeAgendar,
  puedeAprobarDirector,
  puedeAprobarLogistica,
  puedeAsignarMac,
  puedeBorrarComentario,
  puedeBorrarServicio,
  puedeCambiarAplicaTecnico,
  puedeCerrar,
  puedeEditarComentario,
  puedeEditarPedido,
  puedeVerClienteFinal,
  textoAprobacion,
  type Aprobacion,
} from "@/lib/servicios";
import { nombreTipoServicio } from "@/lib/visitas";
import { Dato, Documentos, Seccion } from "../../componentes/detalle-visita";
import { AvisoError } from "../../componentes/estados";
import { EstadoVisita } from "../../componentes/tarjeta-servicio";
import {
  AccionesComentario,
  AgendarTecnico,
  AgregarObservacion,
  AplicaTecnico,
  AsesorMac,
  BorrarServicio,
  CampoEditable,
  CancelarVisita,
  CerrarServicio,
  DecisionDirector,
  DecisionLogistica,
} from "./controles";

const NOMBRE_COMENTARIO: Record<string, string> = {
  solicitud_servicio: "Solicitud",
  observacion_general: "Observación",
  diagnostico_servicio: "Diagnóstico",
  trabajo_realizado_servicio: "Trabajo realizado",
  comentario_queja: "Queja",
  resolucion_queja: "Resolución de queja",
  motivo_cancelacion_visita: "Cancelación de visita",
};

const fechaHora = (v: string | null) => {
  const m = aMarca(v);
  return m === null ? null : formatearFechaHora(m);
};
const fechaUtc = (v: string | null) => {
  const d = diaBogota(v);
  return d ? formatearFecha(Date.parse(`${d}T00:00:00Z`)) : null;
};

function FilaAprobacion({ titulo, a, children }: { titulo: string; a: Aprobacion | null; children?: React.ReactNode }) {
  const estado = textoAprobacion(a);
  return (
    <div className="flex flex-col gap-2 border-t border-borde pt-3 first:border-0 first:pt-0">
      <Dato etiqueta={titulo} valor={estado} />
      {a?.usuario && <Dato etiqueta="Por" valor={`${a.usuario}${a.fecha ? ` · ${a.fecha.slice(0, 16)}` : ""}`} />}
      {a?.documento && <Dato etiqueta="Documento" valor={a.documento} />}
      {a?.observacion && <Dato etiqueta="Observación" valor={a.observacion} />}
      {children}
    </div>
  );
}

/** Vuelve a la lista de donde viene el servicio (abiertos o cerrados). */
export function Volver({ abierto }: { abierto: boolean }) {
  return (
    <Link
      href={abierto ? "/servicios" : "/servicios-cerrados"}
      className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50"
    >
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      {abierto ? "Servicios abiertos" : "Servicios cerrados"}
    </Link>
  );
}

export async function DetalleServicio({ id, usuario }: { id: number; usuario: Usuario }) {
  const equipo = await conEquipo(usuario);
  const r = await obtenerServicio(id, equipo);
  if (r.error !== null) return <><Volver abierto /><AvisoError titulo="No pudimos cargar el servicio" detalle="Revisa tu conexión y vuelve a abrir la página." /></>;
  const s = r.datos;
  if (!s) return <><Volver abierto /><AvisoError titulo="No encontramos este servicio" detalle="No existe o no está a tu cargo." /></>;

  const rol = usuario.rol;
  const abierto = s.estado === true;
  const [comentarios, visitas, lineas, relacionados, tecnicos, asesores] = await Promise.all([
    listarComentarios(s.id),
    listarVisitasServicio(s.id),
    listarProductosYRepuestos(s.id),
    listarRelacionados(s),
    abierto && puedeAgendar(rol) ? listarTecnicosAgendables() : Promise.resolve([]),
    puedeAsignarMac(rol) ? listarAsesoresMac() : Promise.resolve([]),
  ]);
  const listaVisitas = visitas.datos ?? [];
  const activa = listaVisitas.find((v) => v.estado) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div><Volver abierto={abierto} /></div>
      <header className="-mt-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="texto-h1 text-texto">{s.consecutivo}</h1>
          <EstadoVisita estado={abierto ? s.estado_visita : "Terminado"} />
        </div>
        <p className="mt-1 text-sm text-texto-suave">
          {nombreTipoServicio(s.tipo_de_servicio)}
          {abierto ? " · Abierto" : ` · Cerrado${s.fecha_cierre ? ` el ${s.fecha_cierre}` : ""}${s.nombre_cerrado_por ? ` por ${s.nombre_cerrado_por}` : ""}`}
        </p>
      </header>

      <Seccion titulo="Información">
        <Dato etiqueta="Fecha de solicitud" valor={fechaUtc(s.created_at)} />
        <Dato etiqueta="Canal de venta" valor={s.canal_de_venta?.replace(/_/g, " ") ?? null} />
        <Dato etiqueta="Facturado" valor={s.facturado ? "Sí" : "No"} />
        <Dato etiqueta="Decisión del cliente" valor={s.decision_cliente} />
        <Dato etiqueta="Asesor comercial" valor={s.asesor_nombre} />
        <Dato etiqueta="Coordinador" valor={s.coordinador_nombre} />
        <Dato etiqueta="Asesor mac" valor={s.asesor_mac_nombre} />
        <Dato etiqueta="Técnico" valor={s.tecnico_nombre} />
        {puedeEditarPedido(rol) ? (
          <CampoEditable servicioId={s.id} campo="pedido" etiqueta="Número de pedido" inicial={s.numero_de_pedido ?? ""} />
        ) : (
          <Dato etiqueta="Número de pedido" valor={s.numero_de_pedido} />
        )}
        <CampoEditable servicioId={s.id} campo="orden" etiqueta="Orden de venta (digitación, ventas internas)" inicial={s.orden_de_venta ?? ""} />
        {s.soportes_pago && s.soportes_pago.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-texto-suave sm:text-sm">Soportes de pago</p>
            <Documentos urls={s.soportes_pago} />
          </div>
        )}
      </Seccion>

      <Seccion titulo="Cliente o sala">
        <Dato etiqueta="Cliente" valor={s.cliente_nombre} />
        <Dato etiqueta="Sala" valor={s.ubicacion_nombre} />
        <Dato etiqueta="NIT" valor={s.ubicacion_nit} />
        <Dato etiqueta="Dirección" valor={[s.ubicacion_direccion, s.ubicacion_ciudad, s.ubicacion_departamento].filter(Boolean).join(", ")} />
        <Dato etiqueta="Contacto" valor={[s.ubicacion_contacto, s.ubicacion_telefono].filter(Boolean).join(" · ")} />
      </Seccion>

      {s.consumidor_id !== null && puedeVerClienteFinal(rol) && (
        <Seccion titulo="Cliente final">
          <Dato etiqueta="Nombre" valor={s.consumidor_contacto} />
          <Dato etiqueta="Cédula" valor={s.consumidor_cedula} />
          <Dato etiqueta="Teléfono" valor={s.consumidor_telefono} />
          <Dato etiqueta="Correo" valor={s.consumidor_correo} />
          <Dato etiqueta="Dirección" valor={[s.consumidor_direccion, s.consumidor_ciudad, s.consumidor_departamento].filter(Boolean).join(", ")} />
          <Dato etiqueta="Indicaciones" valor={s.consumidor_descripcion_direccion} />
        </Seccion>
      )}

      <Seccion titulo="Productos y repuestos">
        {lineas.error !== null ? (
          <p className="text-sm text-danger">No pudimos cargar los productos.</p>
        ) : lineas.datos.productos.length + lineas.datos.repuestos.length === 0 ? (
          <p className="text-sm text-texto-suave">El servicio no tiene productos ni repuestos.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {[...lineas.datos.productos.map((p) => ({ ...p, clase: "Producto" })), ...lineas.datos.repuestos.map((p) => ({ ...p, clase: "Repuesto" }))].map((p) => (
              <li key={`${p.clase}-${p.id}`} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[0.9375rem] text-texto">{p.nombre ?? p.sku}</p>
                  <p className="text-xs text-texto-suave">{[p.clase, p.sku, p.detalle].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums">× {p.cantidad ?? 1}</span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <Seccion titulo="Agendamiento">
        <AplicaTecnico servicioId={s.id} valor={s.aplica_tecnico === true} editable={abierto && puedeCambiarAplicaTecnico(rol) && !activa} />
        {visitas.error !== null && <p className="text-sm text-danger">No pudimos cargar las visitas.</p>}
        {listaVisitas.length === 0 ? (
          <p className="text-sm text-texto-suave">El servicio no tiene visitas.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {listaVisitas.map((v) => (
              <li key={v.id} className="flex flex-col gap-0.5 py-2.5">
                <p className="text-[0.9375rem] text-texto">
                  {v.nombre ?? "Visita"} {v.estado ? "· Activa" : v.reagendado ? "· Cancelada" : "· Terminada"}
                </p>
                <p className="text-xs text-texto-suave">
                  {[v.tecnico, fechaHora(v.fecha_hora_inicio) ?? "Sin fecha"].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
        {abierto && activa && (
          <CancelarVisita servicioId={s.id} visitaId={activa.id} consecutivo={s.consecutivo} />
        )}
        {abierto && puedeAgendar(rol) && !listaVisitas.some((v) => v.estado && v.nombre === "Preagendado") && !activa && (
          <AgendarTecnico servicioId={s.id} tecnicos={tecnicos} />
        )}
      </Seccion>

      <Seccion titulo="Aprobaciones">
        <FilaAprobacion titulo="Director comercial" a={s.aprobacion_director}>
          {s.aprobacion_director?.estado === "Pendiente" && puedeAprobarDirector(rol) && <DecisionDirector servicioId={s.id} />}
        </FilaAprobacion>
        <FilaAprobacion titulo="Logística" a={s.aprobacion_logistica}>
          {s.aprobacion_logistica?.estado === "Pendiente" && puedeAprobarLogistica(rol) && (
            <DecisionLogistica servicioId={s.id} decision={s.decision_cliente} />
          )}
        </FilaAprobacion>
        <FilaAprobacion titulo="Mac" a={s.aprobacion_mac} />
      </Seccion>

      {relacionados.length > 0 && (
        <Seccion titulo="Servicios relacionados">
          <ul className="flex flex-col gap-2">
            {relacionados.map((x) => (
              <li key={x.id}>
                <Link href={`/servicios/${x.id}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-navy-700 underline-offset-2 hover:underline">
                  {x.consecutivo} · {nombreTipoServicio(x.tipo)} · {x.estado ? "Abierto" : "Cerrado"}
                </Link>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion titulo="Observaciones">
        {comentarios.error !== null ? (
          <p className="text-sm text-danger">No pudimos cargar las observaciones.</p>
        ) : comentarios.datos.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no hay observaciones.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {comentarios.datos.map((c) => (
              <li key={c.id} className="border-l-2 border-sage-300 pl-3">
                <p className="text-xs text-texto-suave">
                  {[NOMBRE_COMENTARIO[c.tipo ?? ""] ?? "Comentario", c.display_name, fechaHora(c.created_at)].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line text-texto">{c.contenido}</p>
                {c.documentos && c.documentos.length > 0 && (
                  <div className="mt-2">
                    <Documentos urls={c.documentos} />
                  </div>
                )}
                <AccionesComentario
                  comentarioId={c.id}
                  texto={c.contenido ?? ""}
                  puedeEditar={abierto && puedeEditarComentario(rol) && c.usuario_id === usuario.id}
                  puedeBorrar={puedeBorrarComentario(rol)}
                />
              </li>
            ))}
          </ol>
        )}
        {abierto && <AgregarObservacion servicioId={s.id} consecutivo={s.consecutivo} />}
      </Seccion>

      {(puedeAsignarMac(rol) || (abierto && puedeCerrar(rol) && !activa) || puedeBorrarServicio(rol)) && (
        <Seccion titulo="Gestión del servicio">
          {puedeAsignarMac(rol) && <AsesorMac servicioId={s.id} actual={s.asesor_mac_id} asesores={asesores} />}
          {abierto && puedeCerrar(rol) && !activa && <CerrarServicio servicioId={s.id} consecutivo={s.consecutivo} />}
          {puedeBorrarServicio(rol) && <BorrarServicio servicioId={s.id} consecutivo={s.consecutivo} />}
        </Seccion>
      )}
    </div>
  );
}

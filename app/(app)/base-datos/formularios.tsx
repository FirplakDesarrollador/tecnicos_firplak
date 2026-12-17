"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA, MENSAJE_ERROR, MENSAJE_EXITO } from "@/app/componentes/estilos";
import { TIPOS_CLIENTE_NUEVO, type EdicionConsumidor, type NuevaSala } from "@/lib/base-datos";
import {
  actualizarConsumidor,
  clientesPorTipo,
  crearCiudad,
  crearCliente,
  crearConsumidor,
  crearSala,
  type OpcionCliente,
  type Resultado,
} from "./acciones";

type Opcion = { id: number; nombre: string };

function Aviso({ r }: { r: Resultado | null }) {
  if (!r) return null;
  return r.ok ? <p role="status" className={MENSAJE_EXITO}>{r.mensaje}</p> : <p role="alert" className={MENSAJE_ERROR}>{r.error}</p>;
}

/** Campo de texto o lista con su error. */
function Campo({
  id,
  etiqueta,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ETIQUETA}>{etiqueta}</label>
      {children}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function useFormulario<T>(inicial: T, enviar: (d: T) => Promise<Resultado>, alGuardar?: (r: Resultado) => void) {
  const [datos, setDatos] = useState<T>(inicial);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  const errores: Record<string, string> = resultado && !resultado.ok ? (resultado.campos ?? {}) : {};
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      const r = await enviar(datos);
      setResultado(r);
      if (r.ok) {
        alGuardar?.(r);
        router.refresh();
      }
    });
  };
  return { datos, setDatos, resultado, pendiente, errores, onSubmit };
}

function Plegable({ boton, children }: { boton: string; children: (cerrar: () => void) => React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className={`${BOTON_SECUNDARIO} self-start`}>
        <Plus size={18} aria-hidden="true" className="text-sage-700" />
        {boton}
      </button>
    );
  return (
    <div className="flex flex-col gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
      {children(() => setAbierto(false))}
      <button type="button" onClick={() => setAbierto(false)} className="h-11 self-start rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50">
        Cerrar
      </button>
    </div>
  );
}

const Girando = () => <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />;

export function CrearCiudad({ zonas }: { zonas: Opcion[] }) {
  return <Plegable boton="Crear ciudad">{() => <FormCiudad zonas={zonas} />}</Plegable>;
}

function FormCiudad({ zonas }: { zonas: Opcion[] }) {
  const id = useId();
  const f = useFormulario({ pais: "Colombia", departamento: "", ciudad: "", zonaId: null as number | null }, crearCiudad);
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-4">
      {(["pais", "departamento", "ciudad"] as const).map((c) => (
        <Campo key={c} id={`${id}-${c}`} etiqueta={{ pais: "País", departamento: "Departamento", ciudad: "Ciudad" }[c]} error={f.errores[c]}>
          <input id={`${id}-${c}`} value={f.datos[c]} onChange={(e) => f.setDatos({ ...f.datos, [c]: e.target.value })} className={CAMPO} maxLength={25} />
        </Campo>
      ))}
      <Campo id={`${id}-zona`} etiqueta="Zona" error={f.errores.zonaId}>
        <select id={`${id}-zona`} value={f.datos.zonaId ?? ""} onChange={(e) => f.setDatos({ ...f.datos, zonaId: e.target.value ? Number(e.target.value) : null })} className={CAMPO}>
          <option value="">Elige la zona</option>
          {zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
        </select>
      </Campo>
      <Aviso r={f.resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={f.pendiente}>{f.pendiente && <Girando />}Crear ciudad</button>
    </form>
  );
}

export function CrearCliente() {
  return <Plegable boton="Crear cliente">{() => <FormCliente />}</Plegable>;
}

function FormCliente() {
  const id = useId();
  const f = useFormulario({ tipo: "", nit: "", nombre: "" }, crearCliente);
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-4">
      <Campo id={`${id}-tipo`} etiqueta="Tipo de cliente" error={f.errores.tipo}>
        <select id={`${id}-tipo`} value={f.datos.tipo} onChange={(e) => f.setDatos({ ...f.datos, tipo: e.target.value })} className={CAMPO}>
          <option value="">Elige el tipo</option>
          {TIPOS_CLIENTE_NUEVO.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </Campo>
      <Campo id={`${id}-nit`} etiqueta="NIT (solo números)" error={f.errores.nit}>
        <input id={`${id}-nit`} inputMode="numeric" value={f.datos.nit} onChange={(e) => f.setDatos({ ...f.datos, nit: e.target.value })} className={CAMPO} maxLength={14} />
      </Campo>
      <Campo id={`${id}-nombre`} etiqueta="Nombre" error={f.errores.nombre}>
        <input id={`${id}-nombre`} value={f.datos.nombre} onChange={(e) => f.setDatos({ ...f.datos, nombre: e.target.value })} className={CAMPO} maxLength={100} />
      </Campo>
      <Aviso r={f.resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={f.pendiente}>{f.pendiente && <Girando />}Crear cliente</button>
    </form>
  );
}

export function CrearConsumidor({ ciudades }: { ciudades: Opcion[] }) {
  return <Plegable boton="Crear cliente final">{() => <FormConsumidor ciudades={ciudades} />}</Plegable>;
}

function FormConsumidor({ ciudades }: { ciudades: Opcion[] }) {
  const id = useId();
  const router = useRouter();
  const f = useFormulario(
    { cedula: "", nombre: "", direccion: "", descripcionDireccion: "", telefono: "", correo: "", ciudadId: null as number | null },
    crearConsumidor,
    (r) => r.ok && r.id && router.push(`/base-datos/clientes-finales/${r.id}`),
  );
  const campos = [
    ["cedula", "Cédula", "numeric"],
    ["nombre", "Nombre completo", "text"],
    ["telefono", "Teléfono", "tel"],
    ["correo", "Correo", "email"],
    ["direccion", "Dirección", "text"],
    ["descripcionDireccion", "Punto de referencia (opcional)", "text"],
  ] as const;
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-4">
      {campos.map(([c, etiqueta, modo]) => (
        <Campo key={c} id={`${id}-${c}`} etiqueta={etiqueta} error={f.errores[c]}>
          <input
            id={`${id}-${c}`}
            type={modo === "email" ? "email" : modo === "tel" ? "tel" : "text"}
            inputMode={modo === "numeric" ? "numeric" : undefined}
            value={f.datos[c]}
            onChange={(e) => f.setDatos({ ...f.datos, [c]: e.target.value })}
            className={CAMPO}
          />
        </Campo>
      ))}
      <Campo id={`${id}-ciudad`} etiqueta="Ciudad" error={f.errores.ciudad}>
        <select id={`${id}-ciudad`} value={f.datos.ciudadId ?? ""} onChange={(e) => f.setDatos({ ...f.datos, ciudadId: e.target.value ? Number(e.target.value) : null })} className={CAMPO}>
          <option value="">Elige la ciudad</option>
          {ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </Campo>
      <Aviso r={f.resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={f.pendiente}>{f.pendiente && <Girando />}Crear cliente final</button>
    </form>
  );
}

export function FormNuevaSala({ ciudades, asesores }: { ciudades: Opcion[]; asesores: Opcion[] }) {
  const id = useId();
  const router = useRouter();
  const [tipo, setTipo] = useState("");
  const [clientes, setClientes] = useState<OpcionCliente[]>([]);
  const vacia: NuevaSala = { clienteId: null, nombre: "", direccion: "", contacto: "", telefono: "", ciudadId: null, asesorId: null };
  const f = useFormulario(vacia, crearSala, (r) => r.ok && r.id && router.push(`/base-datos/salas/${r.id}`));
  useEffect(() => {
    if (!tipo) return;
    let vigente = true;
    clientesPorTipo(tipo).then((l) => vigente && setClientes(l));
    return () => {
      vigente = false;
    };
  }, [tipo]);
  const texto = (c: "nombre" | "direccion" | "contacto" | "telefono", etiqueta: string) => (
    <Campo id={`${id}-${c}`} etiqueta={etiqueta} error={f.errores[c]}>
      <input id={`${id}-${c}`} type={c === "telefono" ? "tel" : "text"} value={f.datos[c]} onChange={(e) => f.setDatos({ ...f.datos, [c]: e.target.value })} className={CAMPO} />
    </Campo>
  );
  const lista = (c: "ciudadId" | "asesorId" | "clienteId", etiqueta: string, opciones: Opcion[], vacio: string) => (
    <Campo id={`${id}-${c}`} etiqueta={etiqueta} error={f.errores[c]}>
      <select id={`${id}-${c}`} value={f.datos[c] ?? ""} onChange={(e) => f.setDatos({ ...f.datos, [c]: e.target.value ? Number(e.target.value) : null })} className={CAMPO}>
        <option value="">{vacio}</option>
        {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
    </Campo>
  );
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-4">
      <Campo id={`${id}-tipo`} etiqueta="Tipo de cliente">
        <select id={`${id}-tipo`} value={tipo} onChange={(e) => { setTipo(e.target.value); f.setDatos({ ...f.datos, clienteId: null }); }} className={CAMPO}>
          <option value="">Elige el tipo</option>
          {TIPOS_CLIENTE_NUEVO.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </Campo>
      {lista("clienteId", "Cliente", clientes.map((c) => ({ id: c.id, nombre: c.nit ? `${c.nombre} · ${c.nit}` : c.nombre })), tipo ? "Elige el cliente" : "Primero elige el tipo")}
      {texto("nombre", "Nombre de la sala u obra")}
      {texto("direccion", "Dirección")}
      {lista("ciudadId", "Ciudad", ciudades, "Elige la ciudad")}
      {texto("contacto", "Persona de contacto")}
      {texto("telefono", "Teléfono")}
      {lista("asesorId", "Asesor comercial", asesores, "Elige el asesor")}
      <Aviso r={f.resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={f.pendiente}>{f.pendiente && <Girando />}Crear sala u obra</button>
    </form>
  );
}

export function FormConsumidorEdicion({
  consumidorId,
  inicial,
  cedula,
  ciudades,
  cambiaNombre,
}: {
  consumidorId: number;
  inicial: EdicionConsumidor;
  cedula: string;
  ciudades: Opcion[];
  cambiaNombre: boolean;
}) {
  const id = useId();
  const f = useFormulario(inicial, (d) => actualizarConsumidor(consumidorId, d));
  const texto = (c: "nombre" | "telefono" | "correo" | "direccion" | "referencia", etiqueta: string, soloLectura = false) => (
    <Campo id={`${id}-${c}`} etiqueta={etiqueta} error={f.errores[c]}>
      <input id={`${id}-${c}`} value={f.datos[c]} readOnly={soloLectura} onChange={(e) => f.setDatos({ ...f.datos, [c]: e.target.value })} className={`${CAMPO} ${soloLectura ? "bg-superficie-suave" : ""}`} />
    </Campo>
  );
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-4">
      <Campo id={`${id}-cedula`} etiqueta="Cédula">
        <input id={`${id}-cedula`} value={cedula} readOnly className={`${CAMPO} bg-superficie-suave`} />
      </Campo>
      {texto("nombre", "Nombre", !cambiaNombre)}
      {texto("telefono", "Teléfono")}
      {texto("correo", "Correo")}
      {texto("direccion", "Dirección")}
      {texto("referencia", "Punto de referencia")}
      <Campo id={`${id}-ciudad`} etiqueta="Ciudad" error={f.errores.ciudadId}>
        <select id={`${id}-ciudad`} value={f.datos.ciudadId ?? ""} onChange={(e) => f.setDatos({ ...f.datos, ciudadId: e.target.value ? Number(e.target.value) : null })} className={CAMPO}>
          <option value="">Elige la ciudad</option>
          {ciudades.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </Campo>
      <Aviso r={f.resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={f.pendiente}>{f.pendiente && <Girando />}Guardar</button>
    </form>
  );
}

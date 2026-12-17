import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from "@/app/componentes/estilos";
import { paginar } from "@/lib/datos/paginar";
import { listarCiudadesSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { createClient } from "@/lib/supabase/server";
import {
  PESTANAS_BD,
  filtrarCiudades,
  filtrarClientes,
  filtrarConsumidores,
  filtrarSalasBD,
  type CiudadBD,
  type ClienteBD,
  type ConsumidorBD,
  type PestanaBD,
  type SalaBD,
} from "@/lib/base-datos";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { CrearCiudad, CrearCliente, CrearConsumidor } from "./formularios";

export const metadata: Metadata = { title: "Base de datos | Técnicos Firplak" };

export default function BaseDatos({ searchParams }: PageProps<"/base-datos">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-5xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Base de datos</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const MAXIMO = 300;
const ERROR = <div className="mt-6"><AvisoError titulo="No pudimos cargar los datos" detalle="Revisa tu conexión e intenta de nuevo." /></div>;

async function Contenido({ searchParams }: { searchParams: PageProps<"/base-datos">["searchParams"] }) {
  const sesion = await exigirModulo("base-datos");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const sp = await searchParams;
  const tab: PestanaBD = PESTANAS_BD.find((p) => p.id === sp.tab)?.id ?? "ciudades";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";

  return (
    <>
      <nav aria-label="Tablas" className="mt-6 flex gap-1 overflow-x-auto border-b border-borde">
        {PESTANAS_BD.map((p) => (
          <Link
            key={p.id}
            href={`/base-datos?tab=${p.id}`}
            aria-current={p.id === tab ? "page" : undefined}
            className={`-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium ${p.id === tab ? "border-navy-700 text-texto-fuerte" : "border-transparent text-texto-suave hover:text-texto"}`}
          >
            {p.texto}
          </Link>
        ))}
      </nav>
      <form method="get" role="search" className="mt-4 flex gap-3">
        <input type="hidden" name="tab" value={tab} />
        <label htmlFor="bd-q" className="sr-only">Buscar</label>
        <input id="bd-q" name="q" type="search" defaultValue={q} placeholder="Buscar" className={CAMPO} enterKeyHint="search" />
        <button type="submit" className={`${BOTON_PRIMARIO} shrink-0`}>
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          Buscar
        </button>
      </form>
      <div className="mt-4 flex flex-col gap-4">
        {tab === "ciudades" && <Ciudades q={q} />}
        {tab === "clientes" && <Clientes q={q} />}
        {tab === "salas" && <Salas q={q} />}
        {tab === "finales" && <Finales q={q} />}
      </div>
    </>
  );
}

function Total({ n, mostrados }: { n: number; mostrados: number }) {
  return (
    <p className="text-sm font-medium text-texto" aria-live="polite">
      {n === 1 ? "1 registro" : `${n} registros`}
      {n > mostrados && `; se muestran los primeros ${mostrados}. Usa la búsqueda para acotar.`}
    </p>
  );
}

function Tabla({ columnas, filas }: { columnas: string[]; filas: { id: number; celdas: (string | null)[]; href?: string }[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-borde bg-superficie shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-superficie-suave text-texto-suave">
          <tr>
            {columnas.map((c) => <th key={c} scope="col" className="px-3 py-2.5 font-medium">{c}</th>)}
            <th scope="col" className="w-10"><span className="sr-only">Abrir</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">
          {filas.map((f) => (
            <tr key={f.id} className={f.href ? "hover:bg-navy-50/40" : undefined}>
              {f.celdas.map((c, i) => (
                <td key={i} className="px-3 py-2.5 text-texto">
                  {i === 0 && f.href ? <Link href={f.href} className="font-medium text-navy-700 underline-offset-2 hover:underline">{c ?? "Sin nombre"}</Link> : (c ?? "")}
                </td>
              ))}
              <td className="pr-3 text-sage-500">{f.href && <ChevronRight size={16} aria-hidden="true" />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Ciudades({ q }: { q: string }) {
  const supabase = await createClient();
  const [r, zonas] = await Promise.all([
    paginar<CiudadBD>((d, h) => supabase.from("query_ciudades").select("id, ciudad, departamento, pais, zona").order("ciudad", { ascending: true }).order("id").range(d, h)),
    supabase.from("query_zonas").select("id, zona").order("zona", { ascending: true }),
  ]);
  if (r.error !== null) return ERROR;
  const lista = filtrarCiudades(r.datos, q);
  return (
    <>
      <CrearCiudad zonas={(zonas.data ?? []).map((z) => ({ id: Number(z.id), nombre: z.zona ?? "" }))} />
      <Total n={lista.length} mostrados={Math.min(lista.length, MAXIMO)} />
      <Tabla columnas={["Ciudad", "Departamento", "País", "Zona"]} filas={lista.slice(0, MAXIMO).map((c) => ({ id: c.id, celdas: [c.ciudad, c.departamento, c.pais, c.zona] }))} />
    </>
  );
}

async function Clientes({ q }: { q: string }) {
  const supabase = await createClient();
  const r = await paginar<ClienteBD>((d, h) => supabase.from("Clientes").select("id, nit, nombre, tipo_de_cliente").order("nombre", { ascending: true }).order("id").range(d, h));
  if (r.error !== null) return ERROR;
  const lista = filtrarClientes(r.datos, q);
  return (
    <>
      <CrearCliente />
      <Total n={lista.length} mostrados={Math.min(lista.length, MAXIMO)} />
      <Tabla columnas={["Nombre", "NIT", "Tipo"]} filas={lista.slice(0, MAXIMO).map((c) => ({ id: c.id, celdas: [c.nombre, c.nit, c.tipo_de_cliente] }))} />
    </>
  );
}

async function Salas({ q }: { q: string }) {
  const supabase = await createClient();
  const r = await paginar<SalaBD>((d, h) =>
    supabase
      .from("query_ubicaciones")
      .select("id, nombre, cliente_nombre, cliente_nit, nombre_contacto, ciudad, coordinador_nombre, direccion")
      .eq("activo", true)
      .order("nombre", { ascending: true })
      .order("id")
      .range(d, h),
  );
  if (r.error !== null) return ERROR;
  const lista = filtrarSalasBD(r.datos, q);
  return (
    <>
      <Link href="/base-datos/salas/nueva" className={`${BOTON_SECUNDARIO} self-start`}>
        <Plus size={18} aria-hidden="true" className="text-sage-700" />
        Crear sala u obra
      </Link>
      <Total n={lista.length} mostrados={Math.min(lista.length, MAXIMO)} />
      <Tabla
        columnas={["Sala u obra", "Cliente", "NIT", "Ciudad", "Contacto"]}
        filas={lista.slice(0, MAXIMO).map((s) => ({ id: s.id, href: `/base-datos/salas/${s.id}`, celdas: [s.nombre, s.cliente_nombre, s.cliente_nit, s.ciudad, s.nombre_contacto] }))}
      />
    </>
  );
}

async function Finales({ q }: { q: string }) {
  const supabase = await createClient();
  // Son decenas de miles: sin búsqueda se muestran los primeros; con búsqueda se acota en la base.
  const patron = q.trim().replace(/[,()*"\\%]/g, " ").trim();
  const base = () =>
    supabase.from("query_consumidores").select("id, contacto, cedula, direccion, ciudad, telefono, correo_electronico");
  const consulta = patron
    ? base()
        .or(["contacto", "cedula", "direccion", "ciudad", "telefono", "correo_electronico"].map((c) => `${c}.ilike."*${patron}*"`).join(","))
        .order("contacto", { ascending: true })
        .limit(1000)
    : base().order("contacto", { ascending: true }).limit(MAXIMO);
  const [{ data, error }, ciudades] = await Promise.all([consulta.returns<ConsumidorBD[]>(), listarCiudadesSala()]);
  const r = error ? ({ datos: null, error: error.message } as const) : ({ datos: data ?? [], error: null } as const);
  if (r.error !== null) return ERROR;
  const lista = filtrarConsumidores(r.datos, q);
  return (
    <>
      <CrearConsumidor ciudades={ciudades} />
      <Total n={lista.length} mostrados={Math.min(lista.length, MAXIMO)} />
      <Tabla
        columnas={["Nombre", "Cédula", "Ciudad", "Teléfono"]}
        filas={lista.slice(0, MAXIMO).map((c) => ({ id: c.id, href: `/base-datos/clientes-finales/${c.id}`, celdas: [c.contacto, c.cedula, c.ciudad, c.telefono] }))}
      />
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleHelp } from "lucide-react";
import { separarAyudas, type Ayuda } from "@/lib/administracion";
import { exigirModulo } from "@/lib/datos/sesion";
import { createClient } from "@/lib/supabase/server";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Ayuda | Técnicos Firplak" };

export default function PaginaAyuda() {
  return (
    <main className="px-seguro mx-auto w-full max-w-5xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Ayuda</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

const esHttps = (url: string) => /^https:\/\//.test(url);

async function Contenido() {
  const sesion = await exigirModulo("ayuda");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ayudas")
    .select("id, titulo_ayuda, link_ayuda, descripcion_ayuda")
    .order("created_at", { ascending: true });
  if (error) return <div className="mt-6"><AvisoError titulo="No pudimos cargar la ayuda" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const lista: Ayuda[] = (data ?? [])
    .map((a) => ({ id: Number(a.id), titulo: a.titulo_ayuda ?? "", link: a.link_ayuda ?? "", descripcion: a.descripcion_ayuda ?? "" }))
    .filter((a) => esHttps(a.link));
  const { videos, imagenes } = separarAyudas(lista);

  if (videos.length + imagenes.length === 0) {
    return (
      <div className="mt-6 rounded-md border border-dashed border-borde px-5 py-8 text-center">
        <CircleHelp size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
        <p className="mt-3 text-sm text-texto-suave">Todavía no hay guías publicadas.</p>
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      {videos.length > 0 && (
        <section aria-labelledby="ayuda-videos">
          <h2 id="ayuda-videos" className="text-lg font-semibold text-texto-fuerte">Videotutoriales</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {videos.map((v) => (
              <li key={v.id} className="overflow-hidden rounded-md border border-borde bg-superficie shadow-sm">
                <video src={v.link} controls preload="metadata" playsInline className="aspect-video w-full bg-navy-900" />
                <div className="p-4">
                  <h3 className="text-[0.9375rem] font-medium text-texto-fuerte">{v.titulo}</h3>
                  {v.descripcion && <p className="mt-1 text-sm whitespace-pre-line text-texto-suave">{v.descripcion}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {imagenes.length > 0 && (
        <section aria-labelledby="ayuda-guias">
          <h2 id="ayuda-guias" className="text-lg font-semibold text-texto-fuerte">Guías ilustradas</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {imagenes.map((i) => (
              <li key={i.id} className="overflow-hidden rounded-md border border-borde bg-superficie shadow-sm">
                <a href={i.link} target="_blank" rel="noopener noreferrer" aria-label={`Abrir la imagen: ${i.titulo}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.link} alt="" loading="lazy" className="w-full bg-superficie-suave object-contain" />
                </a>
                <div className="p-4">
                  <h3 className="text-[0.9375rem] font-medium text-texto-fuerte">{i.titulo}</h3>
                  {i.descripcion && <p className="mt-1 text-sm whitespace-pre-line text-texto-suave">{i.descripcion}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

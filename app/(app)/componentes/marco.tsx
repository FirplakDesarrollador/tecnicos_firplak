import Link from "next/link";
import { Logo } from "../../componentes/logo";

/**
 * Marco de la aplicación: encabezado (logo, módulo actual y menú del usuario),
 * menú lateral desde 768 px y barra inferior en el celular. Recibe cada parte
 * ya resuelta (o envuelta en Suspense) para no depender de la sesión aquí.
 */
export function Marco({
  titulo,
  usuario,
  lateral,
  inferior,
  children,
}: {
  titulo: React.ReactNode;
  usuario: React.ReactNode;
  lateral: React.ReactNode;
  inferior: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-marca px-seguro sticky top-0 z-30 bg-marca pt-[env(safe-area-inset-top)] text-sobre-marca">
        <div className="flex h-16 w-full items-center gap-3 sm:gap-4 md:px-2">
          <Link href="/" className="flex min-h-12 shrink-0 items-center rounded-sm" aria-label="Técnicos Firplak, ir al inicio">
            <Logo variante="wordmark" version="negativo" ancho={120} prioridad />
          </Link>
          <span aria-hidden="true" className="h-5 w-px shrink-0 bg-sobre-marca-suave/50" />
          <div className="min-w-0 flex-1">{titulo}</div>
          {usuario}
        </div>
      </header>

      <div className="flex flex-1">
        {lateral}
        <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      </div>

      {inferior}
    </div>
  );
}

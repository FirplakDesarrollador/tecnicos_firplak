import { Marca } from "./marca";

/**
 * Panel de marca con el enchape de fondo. En el celular ocupa la parte
 * superior; en escritorio, la mitad izquierda de la pantalla.
 */
export function PanelEnchape() {
  return (
    <section className="enchape pt-seguro px-seguro relative flex min-h-[34dvh] flex-col justify-between pb-12 text-white lg:min-h-dvh lg:w-[46%] lg:px-14 lg:pb-14">
      <div className="flex items-center gap-3 pt-2 lg:pt-8">
        <Marca className="h-9 w-9" animada />
        <span className="text-sm font-medium text-white/80">Firplak</span>
      </div>
      <div className="mt-10 max-w-md">
        <h1 className="expandida text-[2.6rem] leading-[0.98] font-bold tracking-tight sm:text-5xl lg:text-6xl">
          Técnicos Firplak
        </h1>
        <p className="mt-4 max-w-xs text-base leading-6 text-white/80 lg:max-w-sm lg:text-lg lg:leading-7">
          Para el equipo de instalación y servicio técnico, en obra y en casa
          del cliente.
        </p>
      </div>
    </section>
  );
}

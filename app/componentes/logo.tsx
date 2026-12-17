import Image from "next/image";

type Variante = "wordmark" | "eslogan";
type Version = "positivo" | "negativo";

const MEDIDAS: Record<Variante, { ancho: number; alto: number; alt: string }> = {
  wordmark: { ancho: 536, alto: 82, alt: "Firplak" },
  eslogan: { ancho: 536, alto: 142, alt: "Firplak, inspirando hogares" },
};

/**
 * Logo oficial de Firplak (PNG de respaldo mientras llega el SVG). Positivo
 * sobre fondos claros y negativo sobre navy (manual, sección 5). Nunca por
 * debajo de 120 px de ancho. Se sirve sin reprocesar para que se vea nítido.
 */
export function Logo({
  variante = "wordmark",
  version,
  ancho,
  className = "",
  prioridad = false,
}: {
  variante?: Variante;
  version: Version;
  ancho: number;
  className?: string;
  prioridad?: boolean;
}) {
  const medida = MEDIDAS[variante];
  const anchoSeguro = Math.max(ancho, 120);
  return (
    <Image
      src={`/brand/firplak-${variante}-${version}.png`}
      alt={medida.alt}
      width={anchoSeguro}
      height={Math.round((anchoSeguro * medida.alto) / medida.ancho)}
      priority={prioridad}
      unoptimized
      className={`h-auto max-w-none ${className}`}
      style={{ width: anchoSeguro }}
    />
  );
}

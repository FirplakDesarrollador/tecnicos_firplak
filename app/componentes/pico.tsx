/**
 * El «pico» (monograma Λ del Brand Book), solo como marca de agua decorativa
 * en zonas de marca (manual de identidad web, sección 6).
 */
export function Pico({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 181 186"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none select-none ${className}`}
    >
      <path d="M67 0h47l67 186h-37L90.5 39 37 186H0z" />
      <path d="M70 186l20.5-55L111 186z" />
    </svg>
  );
}

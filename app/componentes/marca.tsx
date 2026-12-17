/** Marca de Técnicos Firplak: una baldosa en cuatro piezas, una en latón. */
export function Marca({
  className = "",
  animada = false,
}: {
  className?: string;
  animada?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={className}
      focusable="false"
    >
      <rect x="0" y="0" width="18.6" height="18.6" rx="2.4" fill="#F2F4F3" />
      <rect
        x="21.4"
        y="0"
        width="18.6"
        height="18.6"
        rx="2.4"
        fill="#B4873F"
        className={animada ? "pieza-laton" : undefined}
        style={{ transformOrigin: "30.7px 9.3px" }}
      />
      <rect x="0" y="21.4" width="18.6" height="18.6" rx="2.4" fill="#F2F4F3" />
      <rect x="21.4" y="21.4" width="18.6" height="18.6" rx="2.4" fill="#F2F4F3" />
    </svg>
  );
}

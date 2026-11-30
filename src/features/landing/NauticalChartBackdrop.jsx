/**
 * Camada de textura estilo "Carta Náutica" (grade de coordenadas + curvas topográficas sutis)
 * e focos de luz ambiental suaves para destacar cartões translúcidos sem afetar legibilidade.
 */
export function NauticalChartBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {/* Grade cartográfica discreta (opacidade entre 3.5% e 4.5%) */}
      <svg
        className="absolute inset-0 w-full h-full text-ink opacity-[0.035] dark:opacity-[0.045]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="norteia-nautical-grid"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 96 0 L 0 0 0 96"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
            />
            <path
              d="M 48 44 L 48 52 M 44 48 L 52 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
            />
            <circle cx="0" cy="0" r="1.4" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#norteia-nautical-grid)" />
      </svg>

      {/* Curvas topográficas / batimétricas orgânicas sutis (4% a 5%) */}
      <svg
        viewBox="0 0 1440 2000"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full text-accent opacity-[0.04] dark:opacity-[0.05]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M-80 180 C 260 90, 520 270, 860 170 C 1140 88, 1310 150, 1520 110"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-100 245 C 240 165, 560 335, 900 235 C 1170 155, 1340 225, 1540 180"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="6 6"
        />
        <path
          d="M-60 760 C 310 660, 620 880, 990 740 C 1220 650, 1360 710, 1510 675"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M-90 830 C 280 735, 650 945, 1020 810 C 1260 725, 1380 790, 1530 755"
          stroke="currentColor"
          strokeWidth="0.8"
        />
        <path
          d="M-80 1410 C 220 1320, 580 1510, 920 1390 C 1180 1295, 1330 1375, 1510 1330"
          stroke="currentColor"
          strokeWidth="1"
        />
        <circle
          cx="1180"
          cy="460"
          r="240"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="4 8"
        />
        <circle
          cx="260"
          cy="1120"
          r="290"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="4 8"
        />
      </svg>

      {/* Degradê suave de bordas para integrar com o fundo da página */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-page to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-page to-transparent" />
    </div>
  );
}

/**
 * Foco de luz ambiental posicionado atrás de cards principais para valorizar
 * profundidade e glassmorphism discreto sem competir com os números.
 */
export function AmbientLightSpot({ tone = "accent", className = "" }) {
  const colorVar = tone === "pos" ? "var(--pos)" : "var(--accent)";
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full blur-3xl ${className}`}
      style={{
        background: `radial-gradient(circle, rgb(${colorVar} / 0.23) 0%, rgb(${colorVar} / 0.09) 48%, transparent 76%)`,
      }}
    />
  );
}

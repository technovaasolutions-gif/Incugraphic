const EMOJI: Record<string, string> = { agendas: "📒", llaveros: "🔑", figuras: "🧸", vasos: "🥤", tazas: "☕" };
const TINT: Record<string, string> = {
  agendas: "from-neutral-100 to-neutral-200",
  llaveros: "from-neutral-200 to-neutral-100",
  figuras: "from-neutral-100 to-neutral-300",
  vasos: "from-neutral-200 to-neutral-300",
  tazas: "from-neutral-100 to-neutral-200",
};

export function Placeholder({ category, className = "" }: { category: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={category}
      className={`flex items-center justify-center bg-gradient-to-br text-6xl ${TINT[category] ?? "from-line to-cream"} ${className}`}
    >
      <span aria-hidden className="grayscale">{EMOJI[category] ?? "🎁"}</span>
    </div>
  );
}

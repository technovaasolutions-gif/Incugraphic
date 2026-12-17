const EMOJI: Record<string, string> = { agendas: "📒", llaveros: "🔑", figuras: "🧸", vasos: "🥤", tazas: "☕" };
const TINT: Record<string, string> = {
  agendas: "from-sun/40 to-orange-100",
  llaveros: "from-teal/25 to-cyan-100",
  figuras: "from-pink-200 to-rose-100",
  vasos: "from-sky-200 to-indigo-100",
  tazas: "from-orange-200 to-amber-100",
};

export function Placeholder({ category, className = "" }: { category: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={category}
      className={`flex items-center justify-center bg-gradient-to-br text-6xl ${TINT[category] ?? "from-line to-cream"} ${className}`}
    >
      <span aria-hidden>{EMOJI[category] ?? "🎁"}</span>
    </div>
  );
}

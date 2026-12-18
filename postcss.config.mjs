// Tailwind vía PostCSS: funciona igual con Turbopack (dev) y con webpack (build en hosting sin binarios nativos).
const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;

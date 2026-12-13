import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bizu Tracker — Estudo Estratégico para Concursos",
    short_name: "Bizu Tracker",
    description:
      "Ciclo de estudos inteligente, edital verticalizado, cronômetro líquido, Bizuário por questões, flashcards e estatísticas.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#4f46e5",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pinnaa",
    short_name: "Pinnaa",
    description:
      "Find and connect to services that fit your location, insurance and budget.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f4f8f9",
    theme_color: "#047b90",
    icons: [
      {
        src: "/pinnaa-app.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

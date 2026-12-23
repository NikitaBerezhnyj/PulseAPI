import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
  site: "https://nikitaberezhnyj.github.io",
  base: "/PulseAPI",
  integrations: [
    starlight({
      title: "PulseAPI",
      logo: { src: "./src/assets/icon.svg" },
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/NikitaBerezhnyj/PulseAPI" }
      ],
      customCss: [
        "@fontsource/source-sans-3/400.css",
        "@fontsource/source-sans-3/600.css",
        "@fontsource/source-sans-3/700.css",
        "@fontsource/source-code-pro/400.css",
        "./src/styles/theme.css"
      ],
      sidebar: [
        { label: "Start", items: [{ label: "Overview", slug: "index" }, "getting-started", "desktop-app"] },
        { label: "Writing requests", items: ["http-files", "checks", "variables"] },
        { label: "Command line", items: [{ label: "Commands", slug: "cli" }, "ci"] }
      ]
    })
  ]
});

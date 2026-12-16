import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  return {
    base: pages ? "/kerala-handball-association/" : "/",
    build: { outDir: pages ? "pages-dist" : "dist" },
    plugins: pages
      ? [
          {
            name: "public-directory",
            transformIndexHtml(html) {
              return html
                .replace('class="brand" href="/"', 'class="brand" href="#home"')
                .replaceAll('href="/admin"', 'href="#committee"')
                .replaceAll("Committee Login", "Committee");
            },
          },
        ]
      : [],
  };
});

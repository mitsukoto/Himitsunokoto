import { defineConfig } from "vite";
import { copyFileSync } from "node:fs";

export default defineConfig({
  plugins: [
    {
      name: "copy-public-scripts",
      closeBundle() {
        const files = [
          "supabase.js",
          "app.js",
          "articles.js",
          "category.js",
          "article.js",
          "admin.js",
          "settings.js",
          "setting-category.js",
          "series.js"
        ];

        for (const file of files) {
          copyFileSync(file, `dist/${file}`);
        }
      }
    }
  ],

  build: {
    rollupOptions: {
      input: {
        index: "index.html",
        category: "category.html",
        article: "article.html",
        admin: "admin.html",
        settings: "settings.html",
        settingCategory: "setting-category.html",
        specialThanks: "special-thanks.html",
        about: "about.html",
        series: "series.html"
      }
    }
  }
});
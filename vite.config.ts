import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

/**
 * Configuration de build de FOLV2.
 *
 * Reprise des choix qui ont fait leurs preuves sur l'application précédente :
 * découpage des gros vendors en blocs stables (meilleur cache navigateur),
 * SDK Firebase séparé par service, et seuil d'avertissement élevé pour que
 * l'alerte reste utile sur le code applicatif.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@firebase/storage") || id.includes("/firebase/storage/")) return "firebase-storage";
          if (id.includes("@firebase/auth") || id.includes("/firebase/auth/")) return "firebase-auth";
          if (id.includes("@firebase/firestore") || id.includes("/firebase/firestore/")) return "firebase-firestore";
          if (id.includes("node_modules/@firebase/") || id.includes("node_modules/firebase/")) return "firebase-core";
          if (id.includes("node_modules/react-dom/") || id.includes("node_modules/react/")) return "react";
          if (id.includes("node_modules/motion/") || id.includes("node_modules/framer-motion/")) return "motion";
          if (id.includes("node_modules/lucide-react/")) return "icons";
          if (id.includes("node_modules/i18next") || id.includes("node_modules/react-i18next")) return "i18n";
        },
      },
    },
  },
});

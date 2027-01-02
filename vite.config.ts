import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { ownPicturesOnly } from './vite.pictures.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    ownPicturesOnly(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})

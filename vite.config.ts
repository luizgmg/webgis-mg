import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Nome do repositório: o site ficará em usuario.github.io/webgis-mg/
  base: '/webgis-mg/',
  plugins: [react()],
})
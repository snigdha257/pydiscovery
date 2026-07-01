import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Pyodide manages its own WASM loading and should not be pre-bundled.
  optimizeDeps: {
    exclude: ['pyodide'],
  },
})
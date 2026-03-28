import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'url'
import { resolve, dirname } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@katacode/store': resolve(__dirname, 'src/modules/core/store.jsx'),
      '@katacode/adapter': resolve(__dirname, 'src/modules/core/adapter/adapter-context.jsx'),
      '@katacode/locales': resolve(__dirname, 'src/modules/locales/index.js'),
    },
  },
})

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const repoRoot = fileURLToPath(new URL('.', import.meta.url))

/**
 * The admin app (admin/): a separate build from the learner app, so none of
 * its code ships to learners. It reads the same `.env.*` files as the app.
 */
export default defineConfig({
  root: fileURLToPath(new URL('admin', import.meta.url)),
  envDir: repoRoot,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: fileURLToPath(new URL('dist-admin', import.meta.url)),
    emptyOutDir: true,
  },
  server: { port: 5174 },
  preview: { port: 5174 },
})

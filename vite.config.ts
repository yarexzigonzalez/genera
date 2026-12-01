/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { devApi } from './server/devApi.ts'

export default defineConfig(({ mode }) => {
  // Make .env.local values available to the /api functions during `npm run dev`.
  // Only VITE_* values are ever exposed to the browser bundle.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ''))) {
    if (process.env[key] === undefined) process.env[key] = value
  }
  return {
    plugins: [react(), tailwindcss(), devApi()],
    test: {
      environment: 'node',
    },
  }
})

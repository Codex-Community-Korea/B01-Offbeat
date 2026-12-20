import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { localAiApi } from './server/ai/vite.ts'

export default defineConfig({
  plugins: [react(), localAiApi()],
  test: {
    environment: 'node',
  },
})

import { fileURLToPath } from 'node:url'
import { parseApiPort } from '@synora/contracts'
import { defineConfig, loadEnv } from 'vite'

const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, 'SYNORA_API_PORT')
  const port = parseApiPort(process.env.SYNORA_API_PORT ?? env.SYNORA_API_PORT)

  return {
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:' + port },
    },
  }
})

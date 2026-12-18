import { parseApiPort } from '@synora/contracts'
import { createApiServer } from './server.ts'

const port = parseApiPort(process.env.SYNORA_API_PORT)
const host = '127.0.0.1'
const server = createApiServer()

server.once('error', (error) => {
  const code = 'code' in error && typeof error.code === 'string' ? error.code : 'UNKNOWN'
  console.error(JSON.stringify({ event: 'api.start_failed', code }))
  process.exitCode = 1
})

server.listen(port, host, () => {
  console.log(JSON.stringify({ event: 'api.listening', host, port }))
})

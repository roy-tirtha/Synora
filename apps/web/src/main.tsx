import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HEALTH_PATH, isHealthResponse } from '@synora/contracts'

function App() {
  const [connection, setConnection] = useState<'pending' | 'connected' | 'failed'>('pending')

  useEffect(() => {
    const controller = new AbortController()
    const timeout = AbortSignal.timeout(5_000)
    const signal = AbortSignal.any([controller.signal, timeout])

    async function checkHealth() {
      try {
        const response = await fetch(HEALTH_PATH, { signal })
        const payload: unknown = response.ok ? await response.json() : undefined
        setConnection(isHealthResponse(payload) ? 'connected' : 'failed')
      } catch {
        if (!controller.signal.aborted) setConnection('failed')
      }
    }

    void checkHealth()
    return () => controller.abort()
  }, [])

  const messages = {
    pending: 'Checking API connectivity…',
    connected: 'Synora API connected.',
    failed: 'Synora API unavailable. Start the API and reload this page.',
  }

  return (
    <main>
      <h1>Synora</h1>
      <p role="status">{messages[connection]}</p>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Application root is missing')
createRoot(root).render(<App />)

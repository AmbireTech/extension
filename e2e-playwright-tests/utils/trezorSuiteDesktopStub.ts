import { once } from 'events'
import { WebSocketServer } from 'ws'

import TrezorConnect from '@trezor/connect'

/** Where Trezor Connect 10 looks for the Trezor Suite desktop app (`CoreInSuiteDesktop`) */
const SUITE_DESKTOP_PORT = 21335
const SUITE_DESKTOP_PATH = '/connect-ws'
// Message types of `@trezor/connect-common` (`POPUP.HANDSHAKE` and `CORE_CALL`)
const HANDSHAKE = 'popup-handshake'
const CORE_CALL = 'iframe-call'

type ConnectResponse = {
  success: boolean
  payload: unknown
  device?: unknown
}

type ConnectMethod = (params: unknown) => Promise<ConnectResponse>

/** A failure in the shape Trezor Suite answers with: `error` for Connect 10, `payload` for Connect 9 */
const toFailure = (message: string, code?: string) => ({
  success: false,
  error: { message, code },
  payload: { error: message, code }
})

const callTrezorConnect = async (method: string, params: unknown) => {
  const connectMethod = (TrezorConnect as unknown as Record<string, ConnectMethod | undefined>)[
    method
  ]
  if (typeof connectMethod !== 'function') return toFailure(`Unknown method ${method}`)

  try {
    const response = await connectMethod.call(TrezorConnect, params)
    if (response.success) return response

    const { error, code } = response.payload as { error: string; code?: string }
    return toFailure(error, code)
  } catch (error) {
    console.error(`Trezor Suite desktop stub: ${method} failed`, error)
    return toFailure((error as Error).message)
  }
}

/**
 * Stands in for the Trezor Suite desktop app, which Trezor Connect 10 runs its calls in. Trezor
 * Suite Web finds devices only through WebUSB, so it can't reach the emulator. This answers like
 * Suite does (`suite-app/desktop-app-main/src/libs/connect-ws.ts` in trezor-suite) and passes each
 * call to the TrezorConnect of the test process, which reaches the emulator through Trezor Bridge
 * (`initTrezorConnect`). Start it before the extension, as Connect looks for Suite when it starts.
 * Resolves with the function that stops it.
 */
export const startTrezorSuiteDesktopStub = async () => {
  const server = new WebSocketServer({
    host: '127.0.0.1',
    port: SUITE_DESKTOP_PORT,
    path: SUITE_DESKTOP_PATH
  })

  server.on('connection', (socket) => {
    socket.on('message', async (data) => {
      let message: { id: string; type: string; payload?: { method?: string } }
      try {
        message = JSON.parse(data.toString())
      } catch (error) {
        console.error('Trezor Suite desktop stub: a message is not valid JSON', error)
        return
      }

      if (message.type === 'ping') {
        socket.send(JSON.stringify({ id: message.id, type: 'pong' }))
        return
      }

      if (message.type === HANDSHAKE) {
        socket.send(JSON.stringify({ id: message.id, type: HANDSHAKE, payload: 'ok' }))
        return
      }

      // A cancel needs no answer, and the device answers the call it cancels
      if (message.type !== CORE_CALL || !message.payload?.method) return

      const { method, ...params } = message.payload
      const response = await callTrezorConnect(method, params)
      socket.send(JSON.stringify({ ...response, id: message.id }))
    })
  })

  await once(server, 'listening')

  return () =>
    new Promise<void>((resolve, reject) => {
      server.clients.forEach((client) => client.terminate())
      server.close((error) => (error ? reject(error) : resolve()))
    })
}

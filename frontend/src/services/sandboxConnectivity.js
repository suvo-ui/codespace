import { io } from 'socket.io-client'
import { getSandboxAgentUrl, getSandboxManagerHealthUrl, getSandboxStartUrl, normalizeSandboxId } from './endpoints.js'

export async function startSandbox() {
  const response = await fetch(getSandboxStartUrl(), { method: 'POST' })
  const payload = await response.json().catch(() => ({}))

  if (!response.ok || !payload.sandboxId || !payload.previewUrl) {
    throw new Error(payload.message || `Could not start a sandbox (HTTP ${response.status}).`)
  }

  return payload
}

export async function checkSandboxManagerHealth() {
  const response = await fetch(getSandboxManagerHealthUrl())
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.message || `Health check failed with HTTP ${response.status}.`)
  }

  if (payload.status !== 'ok') {
    throw new Error(payload.message || 'The manager returned an unexpected health response.')
  }

  return payload
}

export function connectToSandboxAgent(value, handlers = {}) {
  const sandboxId = normalizeSandboxId(value)
  const socket = io(getSandboxAgentUrl(sandboxId))
  const onConnect = () => handlers.onStatus?.('connected')
  const onDisconnect = (reason) => handlers.onDisconnect?.(reason)
  const onConnectError = (error) => handlers.onConnectError?.(error)
  const onTerminalOutput = (data) => handlers.onOutput?.(data)

  socket.on('connect', onConnect)
  socket.on('disconnect', onDisconnect)
  socket.on('connect_error', onConnectError)
  socket.on('terminal-output', onTerminalOutput)

  return {
    sendTerminalInput(data) {
      if (!socket.connected) {
        throw new Error('The sandbox agent is not connected.')
      }

      socket.emit('terminal-input', data)
    },
    resizeTerminal(dimensions) {
      socket.emit('terminal-resize', dimensions)
    },
    disconnect() {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('terminal-output', onTerminalOutput)
      socket.disconnect()
    },
  }
}

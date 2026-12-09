import { SANDBOX_AGENT_PROXY_PREFIX } from './endpointPaths.js'

const protocol = import.meta.env.VITE_SANDBOX_PROTOCOL || 'http:'

function managerBaseUrl() {
  if (import.meta.env.DEV) return window.location.origin

  const configuredBase = import.meta.env.VITE_SANDBOX_MANAGER_URL?.trim()
  return configuredBase || window.location.origin
}

export function normalizeSandboxId(value) {
  const sandboxId = value.trim()

  if (!sandboxId) {
    throw new Error('Enter a sandbox ID first.')
  }

  // The router accepts exactly one sandbox label before agent/preview.localhost.
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(sandboxId)) {
    throw new Error('Sandbox ID must be a single hostname label (letters, numbers, and hyphens).')
  }

  return sandboxId
}

export function getSandboxManagerHealthUrl() {
  return new URL('/api/sandbox/health', managerBaseUrl()).toString()
}

export function getSandboxStartUrl() {
  return new URL('/api/sandbox/start', managerBaseUrl()).toString()
}

export function getAgentInvocationUrl() {
  const configuredBase = import.meta.env.VITE_AI_ORCHESTRATION_URL?.trim()
  const baseUrl = import.meta.env.DEV
    ? window.location.origin
    : configuredBase || window.location.origin

  return new URL('/api/ai/invoke', baseUrl).toString()
}

export function getSandboxAgentUrl(value) {
  const sandboxId = normalizeSandboxId(value)
  return `${protocol}//${sandboxId}.agent.localhost`
}

export function getSandboxAgentFileUrl(value, endpoint) {
  const sandboxId = normalizeSandboxId(value)
  const allowedEndpoints = new Set(['list-files', 'read-files'])

  if (!allowedEndpoints.has(endpoint)) {
    throw new Error('Unsupported sandbox file endpoint.')
  }

  if (import.meta.env.DEV) {
    const path = `${SANDBOX_AGENT_PROXY_PREFIX}/${encodeURIComponent(sandboxId)}/agent/${endpoint}`
    return new URL(path, window.location.origin)
  }

  return new URL(`/${endpoint}`, getSandboxAgentUrl(sandboxId))
}

export function getSandboxPreviewUrl(value) {
  const sandboxId = normalizeSandboxId(value)
  return `${protocol}//${sandboxId}.preview.localhost`
}

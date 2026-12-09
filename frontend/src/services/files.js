import { getSandboxAgentFileUrl } from './endpoints.js'

async function getJson(url) {
  const response = await fetch(url)
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.message || `File request failed with HTTP ${response.status}.`)
  return payload
}

export async function listSandboxFiles(sandboxId) {
  const payload = await getJson(getSandboxAgentFileUrl(sandboxId, 'list-files'))
  if (!Array.isArray(payload.files)) throw new Error('The file service returned an unexpected list response.')
  return payload.files
}

export async function readSandboxFile(sandboxId, filePath) {
  const url = getSandboxAgentFileUrl(sandboxId, 'read-files')
  url.searchParams.set('files', filePath)
  const payload = await getJson(url)
  const result = payload.results?.find((item) => item && typeof item === 'object' && Object.keys(item).length)
  if (!result) throw new Error('The file service returned no file content.')

  const [, content] = Object.entries(result)[0]
  if (typeof content !== 'string') throw new Error('The file service returned an unexpected file content value.')
  if (content.startsWith('err reading file:')) throw new Error(content)
  return content
}


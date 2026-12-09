import { getAgentInvocationUrl } from './endpoints.js'

export async function streamAgentInvocation({ sandboxId, message, onActivity }) {
  const response = await fetch(getAgentInvocationUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, projectId: sandboxId }),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.message || `Agent request failed with HTTP ${response.status}.`)
  }
  if (!response.body) throw new Error('The Agent response did not include a stream.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  function dispatch(block) {
    const lines = block.split(/\r?\n/)
    const event = lines
      .find((line) => line.startsWith('event:'))
      ?.slice(6)
      .trim()
    const data = lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n')

    if (event === 'error') {
      let payload
      try {
        payload = JSON.parse(data)
      } catch {
        throw new Error(data || 'The Agent stream failed.')
      }
      throw new Error(payload.message || 'The Agent stream failed.')
    }

    if (data) onActivity(data)
  }

  while (true) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })

    const blocks = buffer.split(/\r?\n\r?\n/)
    buffer = blocks.pop() || ''
    blocks.forEach(dispatch)

    if (done) {
      dispatch(buffer)
      break
    }
  }
}

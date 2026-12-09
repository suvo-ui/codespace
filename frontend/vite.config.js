import { lookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { SANDBOX_AGENT_PROXY_PREFIX } from './src/services/endpointPaths.js'

const sandboxIdPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i
const ingressTarget = new URL(process.env.CODESPACE_INGRESS_TARGET || 'http://localhost')
const agentProxyPort = ingressTarget.port ? `:${ingressTarget.port}` : ''
const httpClient = ingressTarget.protocol === 'https:' ? https : http

function lookupSandboxAgentHost(hostname, options, callback) {
  const addressHost = hostname.endsWith('.agent.localhost')
    ? ingressTarget.hostname
    : hostname

  lookup(addressHost, options, callback)
}

function sandboxAgentFilesProxy() {
  const prefix = `${SANDBOX_AGENT_PROXY_PREFIX}/`
  const allowedPaths = new Set(['/list-files', '/read-files'])

  return {
    name: 'codespace-sandbox-agent-files-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith(prefix)) return next()

        void (async () => {
          const requestUrl = new URL(req.url, 'http://vite.local')
          const routeSegments = requestUrl.pathname.slice(prefix.length).split('/')
          const [encodedSandboxId, agentSegment, endpoint] = routeSegments
          let sandboxId

          try {
            sandboxId = decodeURIComponent(encodedSandboxId || '')
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'Invalid sandbox ID.' }))
            return
          }

          if (
            routeSegments.length !== 3 ||
            !sandboxIdPattern.test(sandboxId) ||
            agentSegment !== 'agent' ||
            !endpoint
          ) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'Invalid sandbox Agent proxy route.' }))
            return
          }

          const upstreamPath = `/${endpoint}`
          if (req.method !== 'GET' || !allowedPaths.has(upstreamPath)) {
            res.writeHead(404, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'Unsupported sandbox Agent proxy route.' }))
            return
          }

          const upstreamUrl = new URL(
            `${ingressTarget.protocol}//${sandboxId}.agent.localhost${agentProxyPort}${upstreamPath}${requestUrl.search}`,
          )
          const upstreamRequest = httpClient.get(
            upstreamUrl,
            { lookup: lookupSandboxAgentHost },
            (upstreamResponse) => {
              res.statusCode = upstreamResponse.statusCode || 502
              res.setHeader('Content-Type', upstreamResponse.headers['content-type'] || 'application/json')
              if (upstreamResponse.headers['cache-control']) {
                res.setHeader('Cache-Control', upstreamResponse.headers['cache-control'])
              }
              upstreamResponse.pipe(res)
            },
          )

          req.on('aborted', () => upstreamRequest.destroy())
          upstreamRequest.on('error', (error) => {
            server.config.logger.error(
              `Sandbox Agent proxy failed for ${sandboxId}: ${error.message}`,
            )
            if (!res.headersSent) {
              res.writeHead(502, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ message: 'Could not reach the sandbox Agent through Ingress.' }))
            } else {
              res.destroy(error)
            }
          })
        })()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), sandboxAgentFilesProxy()],
  server: {
    proxy: {
      // Preserve the existing /api/sandbox and /api/ai paths. changeOrigin
      // targets the hostless Ingress rules; it does not add a browser Host header.
      '/api': {
        target: ingressTarget.origin,
        changeOrigin: true,
      },
    },
  },
})

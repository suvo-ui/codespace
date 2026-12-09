# Connectivity proof of concept

This temporary page checks browser connectivity to the existing sandbox manager and to a sandbox already created by the backend. It does not create sandboxes or add isolated terminal sessions.

## Implementation

- `src/services/endpoints.js` centralizes the verified manager health route, sandbox agent hostname, and sandbox preview hostname. The agent and preview use the sandbox ID entered on the page; IDs are checked as a single hostname label.
- `src/services/sandboxConnectivity.js` performs `GET /api/sandbox/health` and owns the Socket.IO connection and its listeners. The client uses default Socket.IO transport negotiation and the default `/socket.io/` path. It listens for `terminal-output` and sends raw terminal data with `terminal-input`.
- `src/App.jsx` provides the health check, connection status and errors, test input/output, and preview iframe.

The Socket.IO agent currently has one PTY shared by all clients for a sandbox. Use a disposable test command and coordinate with anyone else connected to that sandbox.

## Endpoint configuration

In development, `/api/*` stays same-origin in the browser and Vite proxies the existing API paths to the Kubernetes Ingress. The default upstream is `http://localhost`, matching a local Ingress exposed on port 80. If your Ingress is exposed elsewhere, set `CODESPACE_INGRESS_TARGET` to its origin (for example, `http://localhost:8080`) before starting Vite. This setting is server-side and must be an origin, not an API path.

The dev server also proxies the existing Agent file routes `GET /list-files` and `GET /read-files`. It keeps the selected sandbox's actual `<sandbox-id>.agent.localhost` hostname in the upstream URL so the router can dispatch the request; the browser makes a same-origin request and does not set a `Host` header. Node on this machine does not resolve wildcard `.localhost` names, so the dev proxy uses the configured Ingress target's DNS address for the socket lookup while preserving the sandbox hostname in the HTTP request URL. These two routes are forwarded unchanged. For these requests, `CODESPACE_INGRESS_TARGET` supplies the scheme, DNS target and optional port. `VITE_SANDBOX_MANAGER_URL` and `VITE_AI_ORCHESTRATION_URL` are retained for non-development deployments and do not override the same-origin Vite proxy during `npm run dev`. Restart Vite after changing environment variables.

Sandbox URLs use `VITE_SANDBOX_PROTOCOL`, defaulting to `http:` as returned/expected by the current backend contract:

```env
VITE_SANDBOX_PROTOCOL=http:
```

The endpoint helper constructs `http://<sandbox-id>.agent.localhost` and `http://<sandbox-id>.preview.localhost` (or the configured protocol). Socket.IO and the preview iframe still connect directly to those hostnames; the Vite proxy does not change either flow. The browser must resolve the wildcard hostnames and route them to Ingress for those connections. The checked-in deployment configuration does not establish that DNS or Ingress reachability, so verify it in your local Kubernetes setup.

The Agent file proxy is development-only. A deployed frontend still needs its hosting environment to provide same-origin Agent routing or the Agent REST service to allow the frontend origin with CORS enabled.

## Manual browser checklist

1. Start the frontend with `npm run dev`; open it in the browser.
2. Click **Test manager health**. Confirm the manager reports healthy and the response corresponds to the existing `GET /api/sandbox/health` route. If it fails, inspect the configured manager origin, browser console, and Network panel.
3. Enter an existing sandbox ID. Confirm the displayed agent and preview URLs contain that ID and use the `.agent.localhost` and `.preview.localhost` hostnames. Try an empty or multi-label ID and confirm the page blocks an agent connection.
4. Click **Connect agent**. Confirm the state changes from connecting to connected. In the Network panel, inspect the Socket.IO request at the sandbox agent hostname and confirm the browser's default polling/upgrade behavior; the client does not pin WebSocket-only transport.
5. Send `echo connectivity-test`. Confirm the backend receives `terminal-input` and its shell response appears from `terminal-output` in the page. This writes to the sandbox's shared PTY.
6. Click **Disconnect** and confirm the state changes to disconnected. Navigate away and back, then verify the old page connection is cleaned up.
7. Confirm the preview loads inside the iframe. If it fails, try **Open preview** and inspect DNS, Ingress routing, startup readiness, and browser errors.
8. Test with an unreachable sandbox ID and confirm the connection error is visible. Test with the manager unavailable and confirm the health error is visible.

The audit documents no stable error schema, sandbox readiness endpoint, auth, or lifecycle API. A newly created sandbox may not be ready immediately; this page intentionally requires an existing sandbox ID and reports connection failures instead of polling for readiness.

# Frontend Integration Audit

**Scope:** Read-only inspection of the checked-in backend and Kubernetes configuration for browser integration. No implementation was changed as part of this audit.

**Evidence convention:** “Verified” means present in the source/configuration listed. Behavior requiring a running cluster, DNS, an Ingress controller, or a browser has not been runtime-verified. No endpoint is inferred from a feature name alone.

## Executive summary

- Sandbox startup is implemented at `POST /api/sandbox/start`; it creates a Pod and ClusterIP Service and returns an ID plus a preview URL. There is no sandbox list/get/stop/delete lifecycle API, readiness wait, or persistence visible in this repository.
- The sandbox agent implements file listing, reading, writing/updating, and creating. It does not implement rename or delete. File operations use paths under `/workspace` but do not validate or constrain paths against traversal.
- A Socket.IO server and one PTY are created per agent process. The Socket.IO event names are `terminal-input` and `terminal-output`. The single PTY is shared by all clients connected to that sandbox agent.
- The router dispatches by the HTTP `Host` header. Ingress declares wildcard hosts `*.preview.localhost` and `*.agent.localhost`; browser connectivity depends on those hostnames resolving and reaching the Ingress. The repository does not configure wildcard DNS, an Ingress address/port, or a frontend proxy/base URL. Do not use a browser-side manually supplied `Host` header: browsers control it.
- Preview proxying targets each sandbox Service on port 80 (Vite at container port 5173). Agent proxying targets the same Service on port 3000. These Kubernetes DNS names are internally plausible in the shared `default` namespace, subject to a functioning cluster and endpoints.
- No authentication or authorization is implemented on the HTTP routes, Socket.IO, router, or Ingress. Agent Socket.IO CORS is `*`. No application CORS policy is set on the REST endpoints. The supplied Ingress has no TLS configuration.
- Error reporting is incomplete for filesystem batch operations, provisioning, and disconnected/deleted sandboxes. There is no client-facing sandbox disconnection event or reconnection protocol.

## 1. Sandbox creation and lifecycle

### Verified interface

| Item | Finding |
|---|---|
| Create endpoint | `POST /api/sandbox/start` |
| Request | No request fields are read. `express.json()` and `express.urlencoded()` are enabled, but neither body is needed. |
| Success | HTTP `201`, JSON `{ message: "Sandbox created successfully", sandboxId, previewUrl }`; `previewUrl` is `http://${sandboxId}.preview.localhost`. |
| Required headers | No app-specific header. Normal HTTP `Host` routing is required for later preview/agent access. |
| Health | `GET /api/sandbox/health` returns HTTP 200 JSON `{message, status:"ok"}`. |
| Creation work | Calls Kubernetes Pod and Service creation concurrently with `Promise.all`. |
| Runtime topology | Pod contains a Vite/template container on 5173 and an agent container on 3000, sharing an `emptyDir` mounted at `/workspace`; init container copies `/workspace` from image `template` into that volume. |
| Status | **Partially implemented:** creation only. No implemented list, inspect, stop, delete, or lifecycle state endpoint was found. |

Relevant sources: [sandbox API](sandbox/server/src/app.js), [Pod manifest builder](sandbox/server/src/kubernetes/pod.js), [Service manifest builder](sandbox/server/src/kubernetes/service.js), [Kubernetes client config](sandbox/server/src/kubernetes/config.js), [RBAC](k8s/rbac.yml), [sandbox Deployment](k8s/sandbox-deployment.yml).

### Gaps and integration concerns

- Response is sent after API requests are accepted, not after the Pod is Ready or Vite/agent responds. A frontend opening `previewUrl` immediately may see connection errors during startup. No polling endpoint or readiness URL is returned.
- `Promise.all` can leave one resource created if the other creation fails; no rollback is implemented. The async route has no local error mapping or stable error response contract.
- There is no sandbox deletion/cleanup API. Kubernetes RBAC grants `delete`, but the application code found only creates Pods and Services.
- Sandbox data uses `emptyDir`; it is ephemeral and tied to Pod lifetime. The template is copied into the shared volume at pod startup.
- The fixed namespace is `default`. The dynamically named Service selects `app=sandbox,sandboxId=<id>`, matching the Pod labels. Service creation and the Pod have no owner reference shown, so deleting the Pod would not automatically establish a managed lifecycle for its Service.
- The returned preview URL uses HTTP and `.localhost`; it does not communicate a ready state or agent URL.

## 2. File-system APIs

All routes below are implemented by the per-sandbox agent on port 3000. To reach a particular agent through the router, use the sandbox-specific agent host described in section 6; paths are forwarded unchanged. No `/api` prefix is used on these agent routes.

| Operation | Endpoint and request | Response | Status / notes |
|---|---|---|---|
| List | `GET /list-files`, no body or parameters | HTTP 200 JSON `{message, files: string[]}`. Recursively lists files under `/workspace`; omits directories named `node_modules`, `.git`, and `dist`. | Implemented. Errors return HTTP 400 JSON `{message, status:"error"}`. |
| Read | `GET /read-files?files=<comma-separated paths>` | HTTP 200 JSON `{message:"File Contentes:", results: Array<object>}`. Each result maps a path (leading `/workspace` removed) to content, or to an inline `err reading file: ...` string. | Implemented, but not robust. Missing `files` sends 400 without returning; execution then continues to `files.split`, risking a second error response. Per-file read errors still produce overall HTTP 200. Comma in file names cannot be represented unambiguously. |
| Write/update | `PATCH /update-files`, JSON `{ "updates": [{"file":"relative/path", "content":"..."}] }` | HTTP 200 JSON `{message:"File update results", results:Array<object>}`. | Implemented. `writeFile` creates or truncates the target file, but does not create missing parent directories. Per-file errors are encoded in result values while overall status remains 200. |
| Create | `POST /create-files`, JSON `{ "files": [{"file":"relative/path", "content":"..."}] }` | HTTP 200 JSON `{message:"Files created successfully", results:Array<object>}`. | Implemented. Recursively creates parent directories; `writeFile` overwrites an existing file, so this is not exclusive create. Per-file errors can be returned inside an overall HTTP 200. |
| Rename | No route found | — | **Not implemented.** |
| Delete | No route found | — | **Not implemented.** |

Headers: `Content-Type: application/json` for create/update JSON requests. Read/list need no special headers. No auth, CSRF, or user/session header is checked. Express JSON parsing is enabled. No explicit CORS middleware exists for these REST endpoints.

Relevant source: [agent HTTP and Socket.IO implementation](sandbox/agent/src/app.js). The AI orchestration tools call the same `/list-files`, `/read-files`, and `/update-files` routes using internal Kubernetes service DNS; see [AI tools](ai-orchestration/src/agents/tools.js). That is internal service-to-service use, not an additional browser API.

### File path and format risks

- Paths are joined with `/workspace` but not checked for traversal, absolute paths, or symlink escape. A browser-facing filesystem API needs normalized, confined paths and explicit error codes.
- Returned paths are inconsistent: list results are relative paths, while write/create result keys are full `/workspace/...` paths. The requested frontend-facing contract should standardize path format.
- Batch success does not indicate item-level success structurally; values are free-form message strings. The read API puts errors in place of contents.
- No file size limits, concurrency controls, conflict/version checks, or binary file behavior are defined.

## 3. Terminal connectivity through Socket.IO

### Verified connection contract

- Agent Socket.IO server is attached to the agent's HTTP server on port 3000. Its default Socket.IO path is `/socket.io/` (no custom `path` is configured).
- Browser-facing origin/URL intended by current routing: `http://${sandboxId}.agent.localhost`, with Socket.IO at its default path. This URL is derived from the Ingress hostname and router behavior; the sandbox creation response does **not** currently return it.
- Socket.IO may initially use HTTP polling and then upgrade to WebSocket by default. The router proxy has `ws: true` and a separate `upgrade` handler, and Ingress has long proxy read/send/connect timeouts. The repository does not pin `transports: ["websocket"]` or otherwise define the frontend's transport choice.
- On connection, client emits `terminal-input` with data passed directly to `ptyProcess.write(data)`. Server emits `terminal-output` with PTY output string data. There is no acknowledgement or message schema beyond this behavior.
- Required browser headers: no custom auth header is implemented or needed by current code. The browser supplies the correct Host header by virtue of connecting to the agent hostname. Do not set a manual Host header.
- Agent Socket.IO CORS is `{origin:"*", methods:["GET","POST","PATCH"]}`. Credentials are not enabled. REST endpoints have no explicit CORS configuration.

Relevant sources: [agent Socket.IO and PTY](sandbox/agent/src/app.js), [router HTTP/WS dispatch](sandbox/router/src/app.js), [Ingress](k8s/ingress.yml), [router Service](k8s/router-service.yml).

### Status and potential problems

- **Implemented:** one PTY is spawned when the agent process starts, with `cwd=/workspace`, 80 columns and 30 rows. Its output is broadcast with `io.emit` to every socket in that agent process; input from any socket writes to that shared shell.
- There is one shell per sandbox, not one shell per browser client. Multiple users/tabs share input and output. No terminal resize event, session isolation, command exit protocol, or PTY restart behavior is implemented.
- On Socket.IO client disconnect, only a log is emitted. The PTY remains running. On PTY exit, only a log is emitted; there is no client terminal-exit event and no respawn.
- If the sandbox Pod/agent disappears, the transport disconnects, but no app-level error, reconnect guidance, or sandbox state endpoint exists.
- Wildcard CORS is permissive and there is no authorization; any party able to reach an agent hostname can attempt to connect and send terminal input.

## 4. WebSocket upgrade through router and Ingress

### Verified routing

1. Ingress has host rules `*.preview.localhost` and `*.agent.localhost`, both forwarding `/` to `router-service:80`.
2. `router-service` maps port 80 to router container port 3000.
3. The router reads `req.headers.host` for HTTP requests and `req.headers.host` on `upgrade` requests. It accepts a hostname with exactly three labels ending in `.localhost`, extracts `<sandboxId>` and `preview`/`agent`, and selects a proxy.
4. Preview proxy: `http://sandbox-service-<sandboxId>` (Kubernetes Service port 80); agent proxy: `http://sandbox-service-<sandboxId>:3000`.
5. Both proxy instances set `ws: true` and `changeOrigin: true`. Router's HTTP server listens for `upgrade`, destroys sockets when Host parsing fails, and forwards valid upgrades using `proxy.upgrade`.

No manual Host header is needed or viable from browser JavaScript. The browser must connect to a URL whose hostname is the sandbox-specific subdomain; the browser then supplies that Host header automatically.

### Unresolved hostname/connectivity requirement

The source and manifests do **not** establish that `*.preview.localhost` and `*.agent.localhost` resolve to the Ingress controller or that the Ingress is externally reachable on the browser's origin/network. The Ingress has no explicit address, NodePort, host networking, TLS, or DNS configuration in checked-in files. `.localhost` loopback behavior may be useful in a local setup, but it is not a substitute for a configured wildcard route to the cluster's ingress endpoint, especially when browser and cluster are on different machines or networks. This needs deployment-specific verification.

The API service is routed by path at `/api/sandbox`; AI is routed at `/api/ai`. The ingress rules omit a host for those paths. The frontend's own deployment/Ingress is not present in the manifests. Therefore a same-origin public base URL and local dev proxy are not specified.

Potential operational concern: router has one replica and in-memory proxy caches. Ingress has cookie affinity configured, which may keep a client on a router pod, but no multi-replica behavior or cache cleanup is implemented. Since the current router Deployment has one replica, multi-router behavior is not immediately configured.

Relevant sources: [router](sandbox/router/src/app.js), [Ingress](k8s/ingress.yml), [router Deployment](k8s/router-deployment.yml), [router Service](k8s/router-service.yml).

## 5. Live preview routing

- **Returned URL:** `http://${sandboxId}.preview.localhost` in the sandbox creation JSON.
- **Method/protocol:** normal browser HTTP(S) requests according to the URL; current returned scheme is HTTP. The router also proxies WebSocket upgrades for preview hosts.
- **Host dispatch:** `<sandboxId>.preview.localhost` routes to `sandbox-service-<sandboxId>` on port 80, which targets the template container's Vite server on 5173.
- **Vite configuration:** template server binds `0.0.0.0:5173`, allows all hosts (`allowedHosts: true`), and serves the dev server. The image command runs `npm run dev`.
- **Headers:** no application-specific request header; correct DNS/Ingress routing makes the browser send the intended Host header.
- **Status:** proxy and URL generation are implemented. Successful browser reachability and HMR WebSocket behavior are not verified from repository configuration alone.

Potential integration problems: startup/readiness race; no TLS; wildcard hostname resolution and ingress exposure unresolved; host-based local preview may conflict with browser-origin/Cookie policies if the UI is on another host; no preview URL for HTTPS or configurable public base domain; Vite's HMR client needs its WebSocket connection to traverse the same hostname and port, which is not verified here.

## 6. Sandbox-specific service discovery and URL construction

### Inside Kubernetes

- The sandbox Service name is `sandbox-service-${sandboxId}`, namespace `default`, ClusterIP. It exposes port 80 to target 5173 and port 3000 to target 3000. Its selector matches the sandbox Pod's labels.
- Router and AI orchestration construct `http://sandbox-service-${sandboxId}` / `http://sandbox-service-${sandboxId}:3000`. Because these workloads and dynamically created Services use namespace `default`, short service DNS names are expected to resolve within the namespace, subject to live cluster DNS and ready endpoints.
- Preview and agent external hostnames are assembled using `<sandboxId>.preview.localhost` and `<sandboxId>.agent.localhost`. The create response includes only preview URL, not an agent base URL.

### Frontend needs

- A frontend cannot resolve Kubernetes ClusterIP DNS from the user's browser; it must use the Ingress/router hostname. The internal Service DNS is for in-cluster callers only.
- Browser calls to file APIs should target `http(s)://<sandboxId>.agent.localhost/list-files` etc.; Socket.IO should target that same origin with default path `/socket.io/`. Preview should target `http(s)://<sandboxId>.preview.localhost/`.
- The mapping from those hostnames to a browser-reachable Ingress IP/port is **not configured here**. No frontend base URL, environment variable, or URL construction helper is present in the current frontend scaffold.
- Host parsing accepts exactly `<id>.<type>.localhost`; using a custom domain such as `<id>.agent.example.test` would currently be rejected unless router parsing and Ingress rules are updated together.

Relevant sources: [dynamic Service builder](sandbox/server/src/kubernetes/service.js), [router proxy targets and host parser](sandbox/router/src/app.js), [AI internal client](ai-orchestration/src/agents/tools.js), [Ingress](k8s/ingress.yml), [frontend scaffold](frontend/vite.config.js).

## 7. Authentication, authorization, and CORS

- No user authentication or request authorization middleware was found on sandbox, router, agent, or AI HTTP routes. Socket.IO connection authorization middleware is absent.
- Kubernetes authorization is separate: `resource-manager` ServiceAccount/Role/RoleBinding permit get/list/watch/create/delete for Pods and Services in `default`; the sandbox Deployment uses that service account. No application user-to-sandbox ownership check exists.
- Agent Socket.IO CORS explicitly allows all origins (`*`) and GET/POST/PATCH methods. It does not set `credentials: true`.
- No explicit CORS middleware or allowlist is present on the agent's Express REST API, sandbox API, router, or AI API. Same-origin deployments may avoid CORS; cross-origin browser calls would depend on framework/proxy behavior and should not be assumed to work.
- Ingress has no TLS block or TLS annotation. HTTP is the only scheme emitted by the API.
- `ai-orchestration` receives an `OPENAI_API_KEY` from a Kubernetes Secret; this does not constitute frontend auth.

**Integration status:** Treat all sandbox IDs and exposed endpoints as unauthenticated capabilities until application-level authorization is added. If the system is intentionally local-only, the network boundary still needs to be explicit and enforced by deployment configuration.

## 8. Error handling and disconnection behavior

- Sandbox start has no explicit `try/catch`, rollback, or typed error body. Kubernetes errors may become framework-level errors; no stable frontend error format/status is defined.
- File list catches errors and returns 400. Read/write/create catch errors per item and return HTTP 200 with strings. Missing `files` in read sends a response but does not return before dereferencing the missing value.
- There is no consistent error schema, request validation, path validation, or item-level success boolean.
- Router returns JSON for health/readiness only. Invalid or unrecognized Host in normal HTTP falls through to Express's default not-found behavior; invalid Host on WebSocket upgrade is immediately destroyed. Proxy-level upstream errors have no custom frontend-safe handler.
- A sandbox Pod/Service deletion or crash will surface as upstream connection failure; the router does not translate this into a sandbox-specific 404/410/unavailable response. Router proxy caches are not evicted.
- Socket.IO logs connect/disconnect and PTY exit only. It does not emit a structured disconnect reason to application clients or associate the PTY lifetime with a browser session.
- The AI `/api/ai/invoke` route sets SSE headers but, after streaming chunks, calls `res.json({response})`; this is inconsistent with a completed SSE response and is separate from the direct sandbox APIs. Mentioned because it may affect broader frontend integration if the existing AI API is used.

## Recommended changes before frontend integration

1. **Define the public routing contract:** choose a browser-reachable base domain and scheme; configure wildcard DNS and Ingress address/port/TLS accordingly. Return both `previewUrl` and `agentUrl` (or a stable same-origin API route) from sandbox creation. Verify name resolution and a browser WebSocket upgrade from the actual frontend environment.
2. **Add readiness and lifecycle APIs:** wait for Pod readiness before reporting ready, return a sandbox state, and implement stop/delete plus cleanup for Pod and Service. Define behavior for partial create failures.
3. **Harden the file API:** constrain canonical paths to `/workspace`, add rename/delete, consistent relative paths and structured per-file errors, validate bodies and missing parameters, and decide overwrite/conflict semantics.
4. **Make terminal sessions explicit:** decide whether terminal sessions are shared or isolated; define input/output schemas, resize, exit/error and reconnect behavior; add authorization and restrict CORS to trusted UI origins.
5. **Add application access control:** authenticate callers, verify sandbox ownership for every HTTP and Socket.IO connection, and avoid treating an unguessable sandbox UUID as sole authorization.
6. **Standardize browser API errors and origins:** define JSON error shape/status codes; configure REST CORS only if cross-origin access is intended, with explicit origins and credentials policy. Include HTTPS when exposed beyond local development.
7. **Make preview transport deployment-aware:** verify Vite HMR WebSocket path/upgrade through Ingress and add configurable public base URL/scheme rather than hardcoding `.localhost`.

## Unresolved questions requiring deployment/product decisions

1. What host/network runs the browser relative to the Kubernetes cluster, and what exact Ingress address and port should wildcard subdomains resolve to?
2. Is `.localhost` intentionally limited to a local single-machine cluster, or should preview/agent links work from remote browsers?
3. Should terminal state be shared among collaborators or isolated per user/tab? Should a PTY survive browser disconnect?
4. What identity provider and sandbox ownership model should guard API and terminal access?
5. Should browser REST access be same-origin through a UI proxy or cross-origin directly to the agent subdomain?
6. What are the expected sandbox idle timeout, retention, restart, and cleanup semantics?

## Source index

- `sandbox/server/src/app.js` — sandbox health and creation route.
- `sandbox/server/src/kubernetes/pod.js` — per-sandbox Pod and shared workspace setup.
- `sandbox/server/src/kubernetes/service.js` — per-sandbox ClusterIP ports and selectors.
- `sandbox/server/src/kubernetes/config.js` — Kubernetes client configuration.
- `sandbox/agent/src/app.js` — file APIs, PTY, Socket.IO, CORS.
- `sandbox/router/src/app.js` — host parser, HTTP proxy, WebSocket upgrade proxy.
- `k8s/ingress.yml` — path and wildcard host routing/timeouts.
- `k8s/sandbox-deployment.yml`, `k8s/sandbox-service.yml` — manager Deployment/Service.
- `k8s/router-deployment.yml`, `k8s/router-service.yml` — router runtime and Service.
- `k8s/rbac.yml` — Kubernetes resource permissions.
- `skaffold.yaml` — image build and manifest list.
- `sandbox/template/vite.config.js`, `sandbox/template/dockerfile` — preview server setup.
- `ai-orchestration/src/agents/tools.js` — internal calls to agent file APIs.
- `frontend/vite.config.js` — current frontend scaffold configuration; no backend proxy is defined.

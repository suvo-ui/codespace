import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import morgan from "morgan";
import http from "http";

const app = express();

app.use(morgan("combined"));

// Health check
app.get("/api/status/healthz", (req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

// Readiness check
app.get("/api/status/readyz", (req, res) => {
  res.status(200).json({
    status: "ready",
  });
});

// Cache proxy instances for each sandbox
const proxies = {};
const agentproxies = {};

// Preview proxy
function getProxies(sandboxId) {
  if (!proxies[sandboxId]) {
    proxies[sandboxId] = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}`,
      ws: true,
      changeOrigin: true,
      logLevel: "debug",
    });
  }

  return proxies[sandboxId];
}

// Agent proxy
function getAgentProxy(sandboxId) {
  if (!agentproxies[sandboxId]) {
    agentproxies[sandboxId] = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}:3000`,
      ws: true,
      changeOrigin: true,
      logLevel: "debug",
    });
  }

  return agentproxies[sandboxId];
}

// Extract and validate sandbox hostname
function getSandboxInfo(host) {
  if (!host) {
    return null;
  }

  try {
    const hostname = new URL(`http://${host}`).hostname;
    const parts = hostname.split(".");

    if (parts.length !== 3 || parts[2] !== "localhost") {
      return null;
    }

    const [sandboxId, type] = parts;

    if (!sandboxId || !["agent", "preview"].includes(type)) {
      return null;
    }

    return {
      sandboxId,
      type,
    };
  } catch {
    return null;
  }
}

// Dynamic sandbox HTTP proxy
app.use((req, res, next) => {
  const sandboxInfo = getSandboxInfo(req.headers.host);

  if (!sandboxInfo) {
    return next();
  }

  const { sandboxId, type } = sandboxInfo;

  const proxy =
    type === "preview" ? getProxies(sandboxId) : getAgentProxy(sandboxId);

  return proxy(req, res, next);
});

// Create HTTP server
const server = http.createServer(app);

// Dynamic WebSocket proxy
server.on("upgrade", (req, socket, head) => {
  const sandboxInfo = getSandboxInfo(req.headers.host);

  if (!sandboxInfo) {
    socket.destroy();
    return;
  }

  const { sandboxId, type } = sandboxInfo;

  console.log(
    `WS upgrade request: ${req.headers.host}, sandboxId: ${sandboxId}, type: ${type}`,
  );

  socket.on("error", (err) => {
    console.error("WebSocket socket error:", err.message);
  });

  const proxy =
    type === "agent" ? getAgentProxy(sandboxId) : getProxies(sandboxId);

  // Forward WebSocket upgrade using the configured proxy instance
  proxy.upgrade(req, socket, head);
});

export default server;

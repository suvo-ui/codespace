import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import morgan from "morgan";
import http from "http";
import { refreshTTL } from "./config/redis.js";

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
const proxies = new Map();
const agentproxies = new Map();

// Preview proxy
function getProxies(sandboxId) {
  if (!proxies.has(sandboxId)) {
    const proxy = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}`,
      ws: false,
      changeOrigin: true,
      logLevel: "debug",
    });

    proxies.set(sandboxId, proxy);
  }

  return proxies.get(sandboxId);
}

// Agent proxy
function getAgentProxy(sandboxId) {
  if (!agentproxies.has(sandboxId)) {
    const proxy = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}:3000`,
      ws: false,
      changeOrigin: true,
      logLevel: "debug",
    });

    agentproxies.set(sandboxId, proxy);
  }

  return agentproxies.get(sandboxId);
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
app.use(async (req, res, next) => {
  const sandboxInfo = getSandboxInfo(req.headers.host);

  await refreshTTL(sandboxInfo?.sandboxId); // Refresh TTL for the sandbox in Redis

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

// Single dynamic WebSocket upgrade dispatcher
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

  // Only the selected proxy handles this WebSocket upgrade
  proxy.upgrade(req, socket, head);
});

export default server;

import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import morgan from "morgan";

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

const proxies = {};
const agentproxies = {};

function getProxies(sandboxId) {
  if (!proxies[sandboxId]) {
    proxies[sandboxId] = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}`,
      ws: true,
      changeOrigin: true,
    });
  }

  return proxies[sandboxId];
}

function getAgentProxy(sandboxId) {
  if (!agentproxies[sandboxId]) {
    agentproxies[sandboxId] = createProxyMiddleware({
      target: `http://sandbox-service-${sandboxId}:3000`,
      ws: true,
      changeOrigin: true,
    });
  }

  return agentproxies[sandboxId];
}

// Dynamic sandbox proxy
app.use((req, res, next) => {
  const host = req.headers.host;

  const sandboxId = host.split(".")[0];

  if (host.split(".")[1] === "preview")
    return getProxies(sandboxId)(req, res, next);
  if (host.split(".")[1] === "agent")
    return getAgentProxy(sandboxId)(req, res, next);
});

export default app;

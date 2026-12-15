import express from "express";
import morgan from "morgan";
import { createService } from "./kubernetes/service.js";
import { createPod } from "./kubernetes/pod.js";
import { v7 as uuid } from "uuid";
import { createSandboxKey } from "./config/redis.js";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

app.get("/api/sandbox/health", (req, res) => {
  res.status(200).json({
    message: "Sandbox API running successfully",
    status: "ok",
  });
});

app.post("/api/sandbox/start", async (req, res) => {
  const sandboxId = uuid();

  await Promise.all([
    createPod(sandboxId),
    createService(sandboxId),
    createSandboxKey(sandboxId),
  ]);

  return res.status(201).json({
    message: "Sandbox created successfully",
    sandboxId,
    previewUrl: `http://${sandboxId}.preview.localhost`,
  });
});

export default app;

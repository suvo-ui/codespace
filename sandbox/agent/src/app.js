import express from "express";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import { Server } from "socket.io";
import http from "http";
import * as pty from "node-pty";
import os from "os";

const WORKDIR = "/workspace";

const app = express();
const httpServer = http.createServer(app);

app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PATCH"],
  },
});

app.get("/", (req, res) => {
  res.status(200).send({
    message: "Hello from Sandbox agent",
    success: "success",
  });
});

const shell = os.platform() === "win32" ? "powershell.exe" : "bash";

let startupTerminalOutput = "";
let firstTerminalConnection = true;

const ptyProcess = pty.spawn(shell, [], {
  name: "xterm-color",
  cols: 80,
  rows: 30,
  cwd: "/workspace",
  env: { ...process.env, PS1: '\\w $ ' },
});

ptyProcess.onData((data) => {
  if (firstTerminalConnection) startupTerminalOutput += data;
  io.emit("terminal-output", data);
});

ptyProcess.onExit(({ exitCode, signal }) => {
  console.log(`pty process exited with code: ${exitCode},signal: ${signal}`);
});

io.on("connection", (socket) => {
  console.log("Client connected: " + socket.id);

  if (firstTerminalConnection) {
    firstTerminalConnection = false;
    if (startupTerminalOutput) socket.emit("terminal-output", startupTerminalOutput);
    startupTerminalOutput = "";
  }

  socket.on("terminal-input", (data) => {
    ptyProcess.write(data);
  });
  socket.on("terminal-resize", (dimensions) => {
    const cols = Number(dimensions?.cols);
    const rows = Number(dimensions?.rows);
    if (!Number.isInteger(cols) || !Number.isInteger(rows)) return;
    if (cols < 20 || cols > 500 || rows < 5 || rows > 200) return;
    ptyProcess.resize(cols, rows);
  });

  socket.on("disconnect", (reason) => {
    console.log("Client disconnected:", socket.id);
    console.log("Disconnect reason:", reason);
  });
});

app.get("/list-files", async (_, res) => {
  const listFiles = async (dir, baseDir) => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(baseDir, fullPath);

      if (
        entry.isDirectory() &&
        ["node_modules", ".git", "dist"].includes(entry.name)
      )
        continue;

      if (entry.isDirectory())
        files.push(...(await listFiles(fullPath, baseDir)));
      else files.push(relativePath);
    }

    return files;
  };

  try {
    const files = await listFiles(WORKDIR, WORKDIR);
    res.status(200).json({
      message: "Files listed successfully",
      files,
    });
  } catch (error) {
    res.status(400).json({
      message: `Errors listing files ${error.message}`,
      status: "error",
    });
  }
});

/**
 *
 */

app.get("/read-files", async (req, res) => {
  const files = req.query.files;

  if (!files) {
    res.status(400).json({
      message: "No files in the query parameter",
      status: "error",
    });
  }

  const fileList = files.split(",");

  const results = await Promise.all(
    fileList.map(async (file) => {
      const file_path = path.join(WORKDIR, file);

      try {
        const content = await fs.promises.readFile(file_path, "utf-8");

        return {
          [file_path.replace(WORKDIR, "")]: content,
        };
      } catch (error) {
        return {
          [file_path.replace(WORKDIR, "")]:
            `err reading file: ${error.message}`,
        };
      }
    }),
  );

  res.status(200).json({
    message: "File Contentes:",
    results,
  });
});

app.patch("/update-files", async (req, res) => {
  const updates = req.body.updates;

  if (!updates || !Array.isArray(updates)) {
    return res.status(400).json({
      message:
        'Invalid request body expected a JSON object with "update" property',
      status: "error",
    });
  }

  const results = await Promise.all(
    updates.map(async (update) => {
      const { file, content } = update;
      const filePath = path.join(WORKDIR, file);

      try {
        await fs.promises.writeFile(filePath, content, "utf-8");

        return {
          [filePath]: "file updated successfully",
        };
      } catch (error) {
        return {
          [filePath]: `err updating file: ${error.message}`,
        };
      }
    }),
  );

  res.status(200).json({
    message: "File update results",
    results,
  });
});

app.post("/create-files", async (req, res) => {
  const files = req.body.files;

  if (!files || !Array.isArray(files)) {
    return res.status(400).json({
      message:
        'Invalid request body expected a JSON object with "files" property',
      status: "error",
    });
  }

  const results = await Promise.all(
    files.map(async (fileObj) => {
      const { file, content } = fileObj;
      const filePath = path.join(WORKDIR, file);

      try {
        await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
        await fs.promises.writeFile(filePath, content, "utf-8");

        return {
          [filePath]: "file created successfully",
        };
      } catch (error) {
        return {
          [filePath]: `err creating file: ${error.message}`,
        };
      }
    }),
  );

  res.status(200).json({
    message: "Files created successfully",
    results,
  });
});

export default httpServer;

import { useEffect, useRef, useState } from "react";
import {
  getSandboxAgentUrl,
  getSandboxPreviewUrl,
  normalizeSandboxId,
} from "./services/endpoints.js";
import {
  checkSandboxManagerHealth,
  connectToSandboxAgent,
  startSandbox,
} from "./services/sandboxConnectivity.js";
import { streamAgentInvocation } from "./services/agent.js";
import AgentPanel from "./components/workspace/AgentPanel.jsx";
import MainWorkspace from "./components/workspace/MainWorkspace.jsx";
import TerminalDock from "./components/workspace/TerminalDock.jsx";
import WorkspaceBody from "./components/workspace/WorkspaceBody.jsx";
import WorkspaceHeader from "./components/workspace/WorkspaceHeader.jsx";
import WorkspaceShell from "./components/workspace/WorkspaceShell.jsx";

function App() {
  const [sandboxId, setSandboxId] = useState("");
  const [health, setHealth] = useState({ status: "idle", message: "" });
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [connectedSandboxId, setConnectedSandboxId] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [terminalOutput, setTerminalOutput] = useState("");
  const [sendError, setSendError] = useState("");
  const [sandboxStartStatus, setSandboxStartStatus] = useState("idle");
  const [sandboxStartMessage, setSandboxStartMessage] = useState("");
  const [createdSandbox, setCreatedSandbox] = useState(null);
  const [agentMessages, setAgentMessages] = useState([]);
  const [agentBusy, setAgentBusy] = useState(false);
  const connectionRef = useRef(null);

  useEffect(() => () => connectionRef.current?.disconnect(), []);

  const validSandboxId = (() => {
    try {
      return normalizeSandboxId(sandboxId);
    } catch {
      return "";
    }
  })();

  async function testHealth() {
    setHealth({ status: "checking", message: "" });

    try {
      const result = await checkSandboxManagerHealth();
      setHealth({
        status: "healthy",
        message: result.message || "Sandbox manager is healthy.",
      });
    } catch (error) {
      setHealth({
        status: "error",
        message: error.message || "Could not reach the sandbox manager.",
      });
    }
  }

  async function createSandbox() {
    setSandboxStartStatus("starting");
    setSandboxStartMessage("");
    try {
      const result = await startSandbox();
      const id = normalizeSandboxId(result.sandboxId);
      connectionRef.current?.disconnect();
      connectionRef.current = null;
      setSandboxId(id);
      setCreatedSandbox({ id, previewUrl: result.previewUrl });
      setConnectedSandboxId("");
      setConnectionStatus("disconnected");
      setConnectionError("");
      setSandboxStartStatus("created");
      setSandboxStartMessage("Sandbox resources created. The Agent may need a moment before it accepts a connection.");
      setAgentMessages([]);
    } catch (error) {
      setSandboxStartStatus("error");
      setSandboxStartMessage(error.message || "Could not start a sandbox.");
    }
  }

  async function sendAgentMessage(message) {
    if (!validSandboxId || agentBusy) return;
    const userMessage = { id: `${Date.now()}-user`, role: "user", text: message };
    const assistantMessage = { id: `${Date.now()}-agent`, role: "agent", activities: [], status: "streaming" };
    setAgentMessages((current) => [...current, userMessage, assistantMessage]);
    setAgentBusy(true);

    try {
      await streamAgentInvocation({
        sandboxId: validSandboxId,
        message,
        onActivity: (activity) => setAgentMessages((current) => current.map((item) =>
          item.id === assistantMessage.id ? { ...item, activities: [...item.activities, activity] } : item,
        )),
      });
      setAgentMessages((current) => current.map((item) =>
        item.id === assistantMessage.id ? { ...item, status: "complete" } : item,
      ));
    } catch (error) {
      setAgentMessages((current) => current.map((item) =>
        item.id === assistantMessage.id ? { ...item, status: "error", error: error.message || "Agent request failed." } : item,
      ));
    } finally {
      setAgentBusy(false);
    }
  }

  function connect() {
    try {
      const id = normalizeSandboxId(sandboxId);
      connectionRef.current?.disconnect();
      if (connectedSandboxId !== id) setTerminalOutput("");
      setConnectionError("");
      setSendError("");
      setConnectedSandboxId(id);
      setConnectionStatus("connecting");
      connectionRef.current = connectToSandboxAgent(id, {
        onStatus: (status) => {
          setConnectionStatus(status);
          if (status === "connected") setConnectionError("");
        },
        onDisconnect: (reason) => {
          setConnectionStatus("disconnected");
          if (reason && reason !== "io client disconnect") {
            setConnectionError(`Connection closed: ${reason}`);
          }
        },
        onConnectError: (error) => {
          setConnectionStatus("error");
          setConnectionError(error.message || "Socket.IO connection failed.");
        },
        onOutput: (data) => {
          setTerminalOutput((current) =>
            `${current}${String(data)}`.slice(-20000),
          );
        },
      });
    } catch (error) {
      setConnectionStatus("error");
      setConnectionError(
        error.message || "Could not connect to the sandbox agent.",
      );
    }
  }

  function disconnect() {
    connectionRef.current?.disconnect();
    connectionRef.current = null;
    setConnectionStatus("disconnected");
    setConnectionError("");
  }

  function sendTerminalData(data) {
    try {
      if (!connectionRef.current) throw new Error("Connect to a sandbox agent to use the terminal.");
      connectionRef.current.sendTerminalInput(data);
      setSendError("");
    } catch (error) {
      setSendError(error.message || "Could not send terminal input.");
    }
  }

  function resizeTerminal(dimensions) {
    connectionRef.current?.resizeTerminal(dimensions);
  }

  const agentUrl = validSandboxId ? getSandboxAgentUrl(validSandboxId) : "";
  const previewUrl = validSandboxId
    ? createdSandbox?.id === validSandboxId
      ? createdSandbox.previewUrl
      : getSandboxPreviewUrl(validSandboxId)
    : "";

  return (
    <WorkspaceShell
      header={
        <WorkspaceHeader
          sandboxId={sandboxId}
          onSandboxIdChange={setSandboxId}
          onConnect={connect}
          onDisconnect={disconnect}
          onTestHealth={testHealth}
          onStartSandbox={createSandbox}
          sandboxStartStatus={sandboxStartStatus}
          sandboxStartMessage={sandboxStartMessage}
          health={health}
          connectionStatus={connectionStatus}
          connectedSandboxId={connectedSandboxId}
          connectionError={connectionError}
          agentUrl={agentUrl}
          sandboxIdIsInvalid={Boolean(sandboxId.trim()) && !validSandboxId}
        />
      }
      body={({ agentWidth, agentCollapsed, setAgentCollapsed, setAgentWidth, onAgentSplitterKeyDown }) => (
        <WorkspaceBody
          agent={({ collapsed, onToggleCollapse }) => (
            <AgentPanel
              collapsed={collapsed}
              onToggleCollapse={onToggleCollapse}
              messages={agentMessages}
              busy={agentBusy}
              canSend={Boolean(validSandboxId)}
              onSend={sendAgentMessage}
            />
          )}
          main={<MainWorkspace previewUrl={previewUrl} sandboxId={validSandboxId} />}
          agentWidth={agentWidth}
          agentCollapsed={agentCollapsed}
          setAgentCollapsed={setAgentCollapsed}
          setAgentWidth={setAgentWidth}
          onAgentSplitterKeyDown={onAgentSplitterKeyDown}
        />
      )}
      terminal={({ terminalCollapsed, setTerminalCollapsed }) => (
        <TerminalDock
          output={terminalOutput}
          onTerminalData={sendTerminalData}
          onTerminalResize={resizeTerminal}
          sendError={sendError}
          connectedSandboxId={connectedSandboxId}
          connectionStatus={connectionStatus}
          collapsed={terminalCollapsed}
          onToggleCollapse={() => setTerminalCollapsed((collapsed) => !collapsed)}
        />
      )}
    />
  );
}

export default App;

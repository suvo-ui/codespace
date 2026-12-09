const healthLabels = {
  idle: "Manager not checked",
  checking: "Checking manager…",
  healthy: "Manager healthy",
  error: "Manager unavailable",
};

export default function WorkspaceHeader({
  sandboxId,
  onSandboxIdChange,
  onConnect,
  onDisconnect,
  onTestHealth,
  onStartSandbox,
  sandboxStartStatus,
  sandboxStartMessage,
  health,
  connectionStatus,
  connectedSandboxId,
  connectionError,
  agentUrl,
  sandboxIdIsInvalid,
}) {
  return (
    <>
      <div className="workspace-brand">
        <span className="brand-mark" aria-hidden="true">C</span>
        <span>Codespace</span>
      </div>
      <div className="workspace-connection-controls">
        <label className="sandbox-field">
          <span className="visually-hidden">Existing sandbox ID</span>
          <input
            value={sandboxId}
            onChange={(event) => onSandboxIdChange(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && onConnect()}
            placeholder="Existing sandbox ID"
            aria-invalid={sandboxIdIsInvalid}
            aria-describedby={sandboxIdIsInvalid ? "sandbox-id-error" : undefined}
          />
        </label>
        <button className="button button-subtle" onClick={onTestHealth} disabled={health.status === "checking"}>
          {health.status === "checking" ? "Checking…" : "Test manager"}
        </button>
        <button className="button button-primary" onClick={onStartSandbox} disabled={sandboxStartStatus === "starting"}>
          {sandboxStartStatus === "starting" ? "Starting…" : "Start sandbox"}
        </button>
        <button className="button button-primary" onClick={onConnect}>
          Connect agent
        </button>
        <button
          className="button button-subtle"
          onClick={onDisconnect}
          disabled={connectionStatus === "disconnected"}
        >
          Disconnect
        </button>
      </div>
      <div className="workspace-status" aria-live="polite">
        <span className={`status-dot status-${connectionStatus}`} />
        <span>{connectionStatus}</span>
        <span className="status-separator" />
        <span className={health.status === "error" ? "text-error" : ""}>
          {healthLabels[health.status]}
        </span>
      </div>
      {(sandboxIdIsInvalid || health.message || connectionError || sandboxStartMessage) && (
        <div className="header-feedback" role={connectionError || sandboxIdIsInvalid ? "alert" : "status"}>
          {sandboxIdIsInvalid && (
            <span id="sandbox-id-error">Sandbox ID must be a single hostname label (letters, numbers, and hyphens).</span>
          )}
          {health.message && <span>Manager: {health.message}</span>}
          {connectionError && <span>{connectionError}</span>}
          {sandboxStartMessage && <span>{sandboxStartMessage}</span>}
          {agentUrl && connectedSandboxId && (
            <span className="header-agent-url">Agent: {agentUrl}</span>
          )}
        </div>
      )}
    </>
  );
}

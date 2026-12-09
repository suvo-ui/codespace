import { useEffect, useRef, useState } from "react";

function storedNumber(key, fallback) {
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  } catch {
    return fallback;
  }
}

function storedBoolean(key) {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

export default function WorkspaceShell({ header, body, terminal }) {
  const shellRef = useRef(null);
  const [terminalHeight, setTerminalHeight] = useState(() =>
    storedNumber("codespace-terminal-height", 200),
  );
  const [terminalCollapsed, setTerminalCollapsed] = useState(() =>
    storedBoolean("codespace-terminal-collapsed"),
  );
  const [agentWidth, setAgentWidth] = useState(() =>
    storedNumber("codespace-agent-width", Math.min(500, Math.max(380, window.innerWidth * 0.36))),
  );
  const [agentCollapsed, setAgentCollapsed] = useState(() =>
    storedBoolean("codespace-agent-collapsed"),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem("codespace-terminal-height", String(terminalHeight));
      window.localStorage.setItem("codespace-terminal-collapsed", String(terminalCollapsed));
      window.localStorage.setItem("codespace-agent-width", String(agentWidth));
      window.localStorage.setItem("codespace-agent-collapsed", String(agentCollapsed));
    } catch {
      // The workspace remains usable when browser storage is unavailable.
    }
  }, [agentCollapsed, agentWidth, terminalCollapsed, terminalHeight]);

  function resizeTerminal(event) {
    if (terminalCollapsed || !shellRef.current) return;
    const bounds = shellRef.current.getBoundingClientRect();
    const nextHeight = Math.max(148, Math.min(bounds.height - 220, bounds.bottom - event.clientY));
    setTerminalHeight(nextHeight);
  }

  function onTerminalSplitterKeyDown(event) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const delta = event.key === "ArrowUp" ? 16 : -16;
    setTerminalHeight((height) => Math.max(148, Math.min(window.innerHeight - 220, height + delta)));
  }

  function onAgentSplitterKeyDown(event) {
    const isStacked = event.currentTarget.getAttribute("aria-orientation") === "horizontal";
    const decrementKey = isStacked ? "ArrowUp" : "ArrowLeft";
    const incrementKey = isStacked ? "ArrowDown" : "ArrowRight";
    if (event.key !== decrementKey && event.key !== incrementKey) return;
    event.preventDefault();
    const delta = event.key === incrementKey ? 16 : -16;
    const minimum = isStacked ? 160 : 380;
    const maximum = isStacked ? window.innerHeight - 180 : window.innerWidth - 360;
    setAgentWidth((width) => Math.max(minimum, Math.min(maximum, width + delta)));
  }

  return (
    <main
      ref={shellRef}
      className={`workspace-shell${terminalCollapsed ? " terminal-is-collapsed" : ""}`}
      style={{ "--terminal-height": `${terminalHeight}px` }}
    >
      <header className="workspace-header">{header}</header>
      <div className="workspace-content">
        {typeof body === "function"
          ? body({ agentWidth, agentCollapsed, setAgentCollapsed, setAgentWidth, onAgentSplitterKeyDown })
          : body}
      </div>
      <div
        className={`terminal-divider${terminalCollapsed ? " is-collapsed" : ""}`}
        role="separator"
        aria-label="Resize terminal panel"
        aria-orientation="horizontal"
        aria-valuenow={terminalHeight}
        aria-valuemin={148}
        aria-valuemax={Math.max(148, window.innerHeight - 220)}
        tabIndex={terminalCollapsed ? -1 : 0}
        onKeyDown={onTerminalSplitterKeyDown}
        onPointerDown={(event) => {
          if (terminalCollapsed) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          resizeTerminal(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) resizeTerminal(event);
        }}
        onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
      />
      {typeof terminal === "function"
        ? terminal({ terminalCollapsed, setTerminalCollapsed })
        : terminal}
    </main>
  );
}

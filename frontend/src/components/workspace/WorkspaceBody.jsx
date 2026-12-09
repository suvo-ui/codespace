import { useEffect, useState } from "react";

export default function WorkspaceBody({
  agent,
  main,
  agentWidth = 360,
  agentCollapsed = false,
  setAgentCollapsed,
  setAgentWidth,
  onAgentSplitterKeyDown,
}) {
  const [stacked, setStacked] = useState(() => window.matchMedia("(max-width: 760px)").matches);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = (event) => setStacked(event.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function resizeAgent(event) {
    if (!setAgentWidth) return;
    const bounds = event.currentTarget.parentElement.getBoundingClientRect();
    const nextSize = stacked
      ? event.clientY - bounds.top
      : event.clientX - bounds.left;
    const maximum = stacked ? bounds.height - 180 : bounds.width - 320;
    setAgentWidth(Math.max(stacked ? 160 : 380, Math.min(maximum, nextSize)));
  }

  return (
    <section
      className={`workspace-body${stacked ? " is-stacked" : ""}${agentCollapsed ? " agent-is-collapsed" : ""}`}
      aria-label="Workspace panels"
      style={{ "--agent-size": `${agentWidth}px` }}
    >
      <div className="agent-column">
        {typeof agent === "function"
          ? agent({ collapsed: agentCollapsed, onToggleCollapse: () => setAgentCollapsed?.(!agentCollapsed) })
          : agent}
      </div>
      <div
        className="agent-divider"
        role="separator"
        aria-label="Resize Agent panel"
        aria-orientation={stacked ? "horizontal" : "vertical"}
        aria-valuenow={agentWidth}
        aria-valuemin={stacked ? 160 : 380}
        aria-valuemax={Math.round((stacked ? window.innerHeight : window.innerWidth) * 0.75)}
        tabIndex={agentCollapsed ? -1 : 0}
        onKeyDown={onAgentSplitterKeyDown}
        onPointerDown={(event) => {
          if (agentCollapsed) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          resizeAgent(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) resizeAgent(event);
        }}
        onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
      />
      <div className="main-column">{main}</div>
    </section>
  );
}

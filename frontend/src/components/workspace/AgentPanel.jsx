import { useEffect, useRef, useState } from "react";

export default function AgentPanel({
  collapsed = false,
  onToggleCollapse,
  messages = [],
  busy = false,
  canSend = false,
  onSend = () => {},
}) {
  const [draft, setDraft] = useState("");
  const conversationRef = useRef(null);

  useEffect(() => {
    conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function submit(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy || !canSend) return;
    onSend(message);
    setDraft("");
  }

  return (
    <section className={`agent-panel${collapsed ? " is-collapsed" : ""}`} aria-labelledby="agent-panel-title">
      <div className="panel-heading">
        <h1 id="agent-panel-title">AI Agent</h1>
        <button className="icon-button panel-collapse-button" type="button" onClick={onToggleCollapse} aria-label={collapsed ? "Expand Agent panel" : "Collapse Agent panel"} title={collapsed ? "Expand Agent" : "Collapse Agent"}>
          {collapsed ? "›" : "‹"}
        </button>
      </div>
      {!collapsed && <>
        <div className="agent-conversation" ref={conversationRef} aria-live="polite">
          {messages.length === 0 ? (
            <div className="agent-placeholder">
              <span className="agent-placeholder-mark" aria-hidden="true">✳</span>
              <p>AI Agent</p>
              <span>{canSend ? "Describe what you want to build." : "Enter or start a sandbox to begin."}</span>
            </div>
          ) : messages.map((message) => (
            <article className={`agent-message ${message.role}`} key={message.id}>
              <span className="agent-message-label">{message.role === "user" ? "You" : "Agent activity"}</span>
              {message.role === "user" ? <p>{message.text}</p> : (
                <>
                  {message.activities.map((activity, index) => <div className="agent-activity" key={`${message.id}-${index}`}>{activity}</div>)}
                  {message.status === "streaming" && <div className="agent-streaming"><span className="status-dot status-connecting" /> Waiting for activity…</div>}
                  {message.status === "complete" && message.activities.length === 0 && <p className="agent-stream-note">The stream ended without activity events or a final assistant message.</p>}
                  {message.error && <p className="agent-message-error" role="alert">{message.error}</p>}
                </>
              )}
            </article>
          ))}
        </div>
        <form className="agent-composer" onSubmit={submit}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(event);
              }
            }}
            placeholder={canSend ? "Describe what you want to build…" : "Start or connect a sandbox first"}
            aria-label="Message the AI Agent"
            disabled={!canSend || busy}
            rows={3}
          />
          <div className="agent-composer-footer">
            <span>Enter to send · Shift+Enter for a new line</span>
            <button className="button button-primary" type="submit" disabled={!canSend || busy || !draft.trim()}>{busy ? "Working…" : "Send ↑"}</button>
          </div>
        </form>
      </>}
    </section>
  );
}

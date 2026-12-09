import { useState } from "react";
import CodeExplorer from "./CodeExplorer.jsx";

export default function MainWorkspace({ previewUrl, sandboxId }) {
  const [activeTab, setActiveTab] = useState("preview");
  const [previewKey, setPreviewKey] = useState(0);

  return (
    <section className="main-workspace" aria-label="Preview and code workspace">
      <div className="workspace-tabs" role="tablist" aria-label="Workspace mode">
        <button
          className={`workspace-tab ${activeTab === "preview" ? "is-active" : ""}`}
          id="preview-tab"
          role="tab"
          aria-selected={activeTab === "preview"}
          aria-controls="preview-panel"
          onClick={() => setActiveTab("preview")}
        >
          Preview
        </button>
        <button
          className={`workspace-tab ${activeTab === "code" ? "is-active" : ""}`}
          id="code-tab"
          role="tab"
          aria-selected={activeTab === "code"}
          aria-controls="code-panel"
          onClick={() => setActiveTab("code")}
        >
          Code
        </button>
      </div>
      <div className="mode-panel preview-panel" id="preview-panel" role="tabpanel" aria-labelledby="preview-tab" hidden={activeTab !== "preview"}>
          <div className="preview-toolbar">
            <span className="preview-location" title={previewUrl || undefined}>
              {previewUrl || "Preview URL appears when a sandbox ID is entered"}
            </span>
            <div className="preview-actions">
              <button
                className="icon-button"
                type="button"
                onClick={() => setPreviewKey((current) => current + 1)}
                disabled={!previewUrl}
                aria-label="Refresh preview"
                title="Refresh preview"
              >
                ↻
              </button>
              {previewUrl && (
                <a className="button button-subtle preview-open" href={previewUrl} target="_blank" rel="noreferrer">
                  Open preview ↗
                </a>
              )}
            </div>
          </div>
          <div className="preview-viewport">
            {previewUrl ? (
              <iframe
                key={previewKey}
                title="Sandbox preview"
                src={previewUrl}
                className="preview-frame"
              />
            ) : (
              <div className="preview-empty">
                <p>Your preview will appear here</p>
                <span>Enter an existing sandbox ID to load its preview.</span>
              </div>
            )}
          </div>
      </div>
      <div className="mode-panel code-panel" id="code-panel" role="tabpanel" aria-labelledby="code-tab" hidden={activeTab !== "code"}>
        <CodeExplorer sandboxId={sandboxId} active={activeTab === "code"} />
      </div>
    </section>
  );
}

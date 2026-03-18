import { useState } from "react";

export default function TopBar({ pipelineName, setPipelineName, isRunning, status, onRun, onClear, onExport, onNewFlow }) {
  const [editing, setEditing] = useState(false);
  const [tempName, setTempName] = useState(pipelineName);

  const handleNameClick = () => {
    setTempName(pipelineName);
    setEditing(true);
  };

  const handleNameSave = () => {
    setPipelineName(tempName || pipelineName);
    setEditing(false);
  };

  return (
    <div className="topbar">
      <div className="logo">
        <div className="logo-icon">⬡</div>
        <span>FlowMind</span>
        <span className="logo-sub">AI</span>
      </div>

      {editing ? (
        <input
          className="pipeline-name-input"
          value={tempName}
          onChange={(e) => setTempName(e.target.value)}
          onBlur={handleNameSave}
          onKeyDown={(e) => e.key === "Enter" && handleNameSave()}
          autoFocus
        />
      ) : (
        <div className="pipeline-name" onClick={handleNameClick} title="Click to rename">
          {pipelineName}
        </div>
      )}

      <div className="topbar-spacer" />

      <div className="status-indicator">
        <div className={`status-dot ${isRunning ? "live" : status === "Complete" ? "done" : ""}`} />
        <span className="status-text">{status}</span>
      </div>

      <button className="btn" onClick={onNewFlow}>✨ New Flow</button>
      <button className="btn" onClick={onClear}>⬚ Clear</button>
      <button className="btn" onClick={onExport}>↑ Export</button>
      <button
        className={`btn btn-primary ${isRunning ? "running" : ""}`}
        onClick={onRun}
        disabled={isRunning}
      >
        {isRunning ? "⏳ Running..." : "▶ Run Pipeline"}
      </button>
    </div>
  );
}

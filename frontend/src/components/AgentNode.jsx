import { useRef, useState } from "react";

export default function AgentNode({ node, isSelected, onSelect, onDelete, onMove, onStartConnect, onEndConnect, connectingFrom, wrapRef, transform }) {
  const nodeRef = useRef(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);

  const handleMouseDown = (e) => {
    if (e.target.classList.contains("port") || e.target.classList.contains("node-del") || e.target.classList.contains("node-prompt")) return;
    e.preventDefault();
    e.stopPropagation();
    isDragging.current = true;
    // Store offset in world coords
    dragOffset.current = { x: e.clientX, y: e.clientY };
    const startX = node.x;
    const startY = node.y;

    const handleMove = (me) => {
      if (!isDragging.current) return;
      const scale = transform?.scale ?? 1;
      const dx = (me.clientX - dragOffset.current.x) / scale;
      const dy = (me.clientY - dragOffset.current.y) / scale;
      onMove(Math.max(0, startX + dx), Math.max(0, startY + dy));
    };

    const handleUp = () => {
      isDragging.current = false;
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleUp);
    };

    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleUp);
  };

  const statusColors = { idle: "#7070a0", running: "#f5a623", done: "#10d97a", error: "#ff5566" };
  const borderColors = { idle: "rgba(255,255,255,0.12)", running: "#f5a623", done: "#10d97a", error: "#ff5566" };
  const { type, status, result } = node;

  let displayResult = result || "";
  if (displayResult.length > 80) displayResult = displayResult.substring(0, 77) + "...";

  return (
    <div
      ref={nodeRef}
      className={`node ${isSelected ? "selected" : ""} ${status}`}
      style={{
        left: node.x,
        top: node.y,
        borderColor: isSelected ? "#7c5cfc" : borderColors[status],
        boxShadow: isSelected
          ? "0 0 0 3px rgba(124,92,252,0.2), 0 8px 32px rgba(0,0,0,0.5)"
          : status === "running"
          ? "0 0 0 3px rgba(245,166,35,0.2), 0 0 24px rgba(245,166,35,0.15)"
          : status === "done"
          ? "0 0 0 3px rgba(16,217,122,0.12)"
          : status === "error"
          ? "0 0 0 3px rgba(255,85,102,0.15)"
          : "0 4px 20px rgba(0,0,0,0.4)",
      }}
      onMouseDown={handleMouseDown}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="node-header">
        <div
          className="node-icon"
          style={{ background: type.color + "22", border: `1px solid ${type.color}55` }}
        >
          {type.icon}
        </div>
        <div className="node-title" style={{ color: type.color }}>{type.name}</div>
        <div className="node-badge" style={{ background: type.color + "22", color: type.color }}>
          {type.badge}
        </div>
        <button className="node-del" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Delete node">✕</button>
      </div>

      {/* Body */}
      <div className="node-body">
        <div className="node-prompt" title={node.prompt}>
          {node.prompt.substring(0, 58)}{node.prompt.length > 58 ? "…" : ""}
        </div>

        {/* Status */}
        <div className="node-status">
          {status === "running" && (
            <>
              <div className="spin" />
              <span style={{ color: "#f5a623" }}>Processing…</span>
            </>
          )}
          {status === "done" && <span style={{ color: "#10d97a" }}>✓ Done</span>}
          {status === "error" && <span style={{ color: "#ff5566" }}>✗ Error</span>}
          {status === "idle" && <span style={{ color: "#7070a0" }}>idle</span>}
        </div>

        {/* Progress bar */}
        {status === "running" && (
          <div className="progress-bar">
            <div className="progress-fill" />
          </div>
        )}

        {/* Output preview */}
        {status === "done" && result && (
          <div className="node-output-preview">{displayResult}</div>
        )}
      </div>

      {/* Ports */}
      <div
        id={`port-in-${node.id}`}
        className="port port-in"
        onMouseUp={(e) => {
          e.stopPropagation();          // prevent canvas mouseup from firing first
          onEndConnect(connectingFrom); // pass the source so Canvas can register the edge
        }}
      />
      <div
        id={`port-out-${node.id}`}
        className="port port-out"
        onMouseDown={(e) => { e.stopPropagation(); onStartConnect(); }}
      />
    </div>
  );
}

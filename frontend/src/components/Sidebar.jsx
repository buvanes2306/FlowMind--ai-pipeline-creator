import { useState } from "react";
import { AGENT_TYPES } from "../data/agents";

const PRESET_LIST = [
  { key: "feedback", label: "💬 Feedback Analyzer" },
  { key: "research", label: "🔬 Research Pipeline" },
  { key: "code",     label: "💻 Code Review" },
  { key: "news",     label: "📰 Fake News Detector" },
];

export default function Sidebar({ onAddNode, onLoadPreset, nodeCount, edgeCount }) {
  const [activePreset, setActivePreset] = useState("feedback");

  const handleDragStart = (e, typeId) => {
    e.dataTransfer.setData("agentType", typeId);
  };

  const handlePreset = (key) => {
    setActivePreset(key);
    onLoadPreset(key);
  };

  return (
    <div className="sidebar">
      <div className="sidebar-section">
        <div className="sidebar-title">Agent Blocks</div>
        {AGENT_TYPES.map((agent) => (
          <div
            key={agent.id}
            className="agent-pill"
            draggable
            onDragStart={(e) => handleDragStart(e, agent.id)}
            title={`Drag to add ${agent.name} agent`}
          >
            <div className="agent-icon" style={{ background: agent.color + "22", border: `1px solid ${agent.color}44` }}>
              {agent.icon}
            </div>
            <div className="agent-info">
              <div className="agent-name" style={{ color: agent.color }}>{agent.name}</div>
              <div className="agent-desc">{agent.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="sidebar-section">
        <div className="sidebar-title">Presets</div>
        {PRESET_LIST.map((p) => (
          <button
            key={p.key}
            className={`preset-btn ${activePreset === p.key ? "active" : ""}`}
            onClick={() => handlePreset(p.key)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="sidebar-stats">
        <div className="sidebar-title">Canvas Stats</div>
        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-value" style={{ color: "#a78bfa" }}>{nodeCount}</div>
            <div className="stat-label">Agents</div>
          </div>
          <div className="stat-box">
            <div className="stat-value" style={{ color: "#2dd4bf" }}>{edgeCount}</div>
            <div className="stat-label">Edges</div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useRef, useEffect, useState } from "react";
import { SAMPLES } from "../data/presets";

export default function RightPanel({
  activeTab, onTabChange,
  selectedNode, results, logs,
  userInput, onUserInputChange,
  isBatchMode, setIsBatchMode,
  maxTokens, onMaxTokensChange,
  temperature, onTemperatureChange,
  onUpdatePrompt, onSetSample,
  isFileMode, setIsFileMode,
  uploadedFile, fileResult, onUploadFile,
}) {
  const logsRef = useRef(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  useEffect(() => {
    if (resultsRef.current) resultsRef.current.scrollTop = resultsRef.current.scrollHeight;
  }, [results]);

  const formatResult = (text) => {
    // Try to parse and pretty-print JSON
    try {
      const parsed = JSON.parse(text);
      return JSON.stringify(parsed, null, 2);
    } catch (e) {
      return text;
    }
  };

  const highlightResult = (text) => {
    return text
      .replace(/\b(Positive)\b/g, '<span class="tag-positive">$1</span>')
      .replace(/\b(Negative)\b/g, '<span class="tag-negative">$1</span>')
      .replace(/\b(Neutral)\b/g, '<span class="tag-neutral">$1</span>')
      .replace(/(ACTION:|REASON:|PRIORITY:|TIMEFRAME:|##\s[\w\s]+)/g, '<span class="tag-label">$1</span>')
      .replace(/("sentiment"|"category"|"confidence"|"keywords"|"emotions"|"key_phrases"|"subcategory"|"tags")/g, '<span class="tag-key">$1</span>');
  };

  const confidenceBadge = (tier) => {
    if (!tier) return null;
    const colors = { HIGH: "#10d97a", MEDIUM: "#f5a623", LOW: "#ff5566", UNCERTAIN: "#7070a0" };
    const c = colors[tier] || "#7070a0";
    return (
      <span style={{
        fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
        background: c + "22", color: c, border: `1px solid ${c}55`, letterSpacing: "0.5px",
      }}>{tier}</span>
    );
  };

  return (
    <div className="right-panel">
      {/* Tabs */}
      <div className="panel-tabs">
        {["output", "config", "logs"].map((tab) => (
          <div
            key={tab}
            className={`tab ${activeTab === tab ? "active" : ""}`}
            onClick={() => onTabChange(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </div>
        ))}
      </div>

      {/* OUTPUT TAB */}
      {activeTab === "output" && (
        <div className="panel-content">

          {/* Mode toggle */}
          <div className="panel-section" style={{ display: "flex", gap: 8 }}>
            <button
              className={`sample-btn ${!isFileMode ? "active-mode" : ""}`}
              style={{ flex: 1, borderColor: !isFileMode ? "#7c5cfc" : undefined, color: !isFileMode ? "#a78bfa" : undefined }}
              onClick={() => setIsFileMode(false)}
            >Text Mode</button>
            <button
              className={`sample-btn ${isFileMode ? "active-mode" : ""}`}
              style={{ flex: 1, borderColor: isFileMode ? "#10d97a" : undefined, color: isFileMode ? "#10d97a" : undefined }}
              onClick={() => setIsFileMode(true)}
            >File Mode</button>
          </div>

          {/* TEXT MODE */}
          {!isFileMode && (
            <div className="panel-section">
              <div className="panel-label">Pipeline Input</div>
              <textarea
                className="input-box"
                value={userInput}
                onChange={(e) => onUserInputChange(e.target.value)}
                placeholder="Paste your text here, or pick a sample below…"
                rows={5}
              />
              <div className="sample-row">
                <button className="sample-btn" onClick={() => onSetSample("feedback")}>Sample feedback</button>
                <button className="sample-btn" onClick={() => onSetSample("code")}>Sample code</button>
                <button className="sample-btn" onClick={() => onSetSample("news")}>Sample article</button>
              </div>
              <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" id="batchMode" checked={isBatchMode} onChange={(e) => setIsBatchMode(e.target.checked)} />
                <label htmlFor="batchMode" style={{ fontSize: 12, color: "#a0a0c0", cursor: "pointer" }}>
                  Batch Mode (Run each line separately)
                </label>
              </div>
            </div>
          )}

          {/* FILE MODE */}
          {isFileMode && (
            <div className="panel-section">
              <div className="panel-label">Upload File</div>
              <label className="file-upload-box">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls,.json"
                  style={{ display: "none" }}
                  onChange={(e) => e.target.files[0] && onUploadFile(e.target.files[0])}
                />
                {uploadedFile ? (
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 20, marginBottom: 4 }}>📄</div>
                    <div style={{ fontSize: 11, color: "#10d97a", fontWeight: 700 }}>{uploadedFile.filename}</div>
                    <div style={{ fontSize: 10, color: "#7070a0", marginTop: 2 }}>{uploadedFile.rows} rows &bull; {uploadedFile.columns.length} columns</div>
                    <div style={{ fontSize: 10, color: "#a78bfa", marginTop: 2 }}>Text column: "{uploadedFile.text_column}"</div>
                    <div style={{ fontSize: 10, color: "#7070a0", marginTop: 4 }}>Click to change file</div>
                  </div>
                ) : (
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 28, marginBottom: 6, opacity: 0.4 }}>+</div>
                    <div style={{ fontSize: 11, color: "#7070a0" }}>Click to upload CSV / Excel / JSON</div>
                  </div>
                )}
              </label>

              {/* Preview table */}
              {uploadedFile && uploadedFile.preview && (
                <div style={{ marginTop: 10 }}>
                  <div className="panel-label">Preview (first 5 rows)</div>
                  <FileTable rows={uploadedFile.preview} cols={uploadedFile.columns} highlight={[]} />
                </div>
              )}
            </div>
          )}

          {/* FILE RESULT */}
          {isFileMode && fileResult && (
            <div className="panel-section">
              <div style={{ fontSize: 11, color: "#10d97a", marginBottom: 8, fontWeight: 700 }}>
                {fileResult.message}
              </div>
              <div className="panel-label">Result Preview</div>
              <FileTable rows={fileResult.preview} cols={Object.keys(fileResult.preview[0] || {})} highlight={fileResult.new_columns} />
              <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                <a
                  href="http://localhost:8000/api/download-result?fmt=csv"
                  download
                  className="btn btn-primary"
                  style={{ flex: 1, justifyContent: "center", textDecoration: "none", fontSize: 11 }}
                >
                  Download CSV
                </a>
                <a
                  href="http://localhost:8000/api/download-result?fmt=excel"
                  download
                  className="btn"
                  style={{ flex: 1, justifyContent: "center", textDecoration: "none", fontSize: 11 }}
                >
                  Download Excel
                </a>
              </div>
            </div>
          )}

          {/* TEXT MODE RESULTS */}
          {!isFileMode && (
            <div className="panel-section" ref={resultsRef} style={{ overflowY: "auto", maxHeight: "calc(100vh - 320px)" }}>
              {results.length === 0 ? (
                <div className="empty-state">Run a pipeline to see results here</div>
              ) : (
                results.map((r, i) => {
                  const isNewBatch = r.batchIndex && (i === 0 || results[i-1].batchIndex !== r.batchIndex);
                  return (
                    <div key={i}>
                      {isNewBatch && (
                        <div style={{ marginTop: 16, marginBottom: 8, paddingBottom: 4, borderBottom: "1px solid #333", fontSize: 11, color: "#888", fontWeight: "bold" }}>
                          BATCH ITEM {r.batchIndex}: {r.originalInput.substring(0, 40)}{r.originalInput.length > 40 ? "..." : ""}
                        </div>
                      )}
                      <div className="result-card" style={{ borderLeft: `3px solid ${r.node.type.color}` }}>
                        <div className="result-agent" style={{ color: r.node.type.color, display: "flex", alignItems: "center", gap: 6 }}>
                          {r.node.type.icon} {r.node.type.name}
                          {confidenceBadge(r.confidenceTier)}
                          {r.healed && (
                            <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: "#7c5cfc22", color: "#a78bfa", border: "1px solid #7c5cfc55" }}>
                              🔁 auto-corrected
                            </span>
                          )}
                        </div>
                        <div className="result-text" dangerouslySetInnerHTML={{ __html: highlightResult(formatResult(r.result)) }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* CONFIG TAB */}
      {activeTab === "config" && (
        <div className="panel-content">
          <div className="panel-section">
            <div className="panel-label">Selected Node</div>
            {selectedNode ? (
              <SelectedNodeConfig node={selectedNode} onUpdatePrompt={onUpdatePrompt} />
            ) : (
              <div className="empty-state">Click a node to configure it</div>
            )}
          </div>

          <div className="panel-section">
            <div className="panel-label" style={{ marginTop: 0 }}>Pipeline Settings</div>

            <div className="config-field">
              <label className="config-label">Engine</label>
              <select className="config-select">
                <option>HuggingFace (local — free)</option>
              </select>
            </div>
            <div className="config-field">
              <label className="config-label">Models in use</label>
              <div style={{ fontSize: 10, color: "#7070a0", fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.8 }}>
                Sentiment → DistilBERT SST-2<br />
                Summary → DistilBART CNN<br />
                Classify → BART zero-shot
              </div>
            </div>

            <div className="config-field">
              <label className="config-label">
                Max tokens per agent: <strong>{maxTokens}</strong>
              </label>
              <input
                type="range" min="100" max="1000" step="50"
                value={maxTokens}
                onChange={(e) => onMaxTokensChange(parseInt(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>

            <div className="config-field">
              <label className="config-label">
                Temperature: <strong>{temperature.toFixed(1)}</strong>
              </label>
              <input
                type="range" min="0" max="1" step="0.1"
                value={temperature}
                onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>

            <div className="config-field">
              <label className="config-label">Execution Mode</label>
              <select className="config-select">
                <option>Sequential</option>
                <option>Parallel (where possible)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* LOGS TAB */}
      {activeTab === "logs" && (
        <div className="panel-content" ref={logsRef} style={{ overflowY: "auto" }}>
          <div className="panel-section">
            {logs.length === 0 ? (
              <div className="empty-state">No logs yet</div>
            ) : (
              logs.map((log, i) => (
                <div key={i} className="log-entry">
                  <span className="log-time">{log.time}</span>
                  <span className="log-msg">{log.msg}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FileTable({ rows, cols, highlight }) {
  if (!rows || rows.length === 0) return null;
  return (
    <div style={{ overflowX: "auto", fontSize: 10, borderRadius: 6, border: "1px solid rgba(255,255,255,0.08)" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 300 }}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} style={{
                padding: "5px 8px", textAlign: "left", whiteSpace: "nowrap",
                background: highlight.includes(c) ? "rgba(16,217,122,0.15)" : "rgba(255,255,255,0.05)",
                color: highlight.includes(c) ? "#10d97a" : "#a0a0c0",
                borderBottom: "1px solid rgba(255,255,255,0.08)",
                fontWeight: 700, letterSpacing: "0.5px",
              }}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)" }}>
              {cols.map((c) => (
                <td key={c} style={{
                  padding: "4px 8px", maxWidth: 160, overflow: "hidden",
                  textOverflow: "ellipsis", whiteSpace: "nowrap",
                  color: highlight.includes(c) ? "#e8e8f0" : "#7070a0",
                  borderBottom: "1px solid rgba(255,255,255,0.04)",
                }} title={String(row[c] ?? "")}>
                  {String(row[c] ?? "").substring(0, 60)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SelectedNodeConfig({ node, onUpdatePrompt }) {
  const [prompt, setPrompt] = useState(node.prompt);

  useEffect(() => { setPrompt(node.prompt); }, [node]);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <div
          style={{
            width: 28, height: 28, borderRadius: 7,
            background: node.type.color + "22",
            border: `1px solid ${node.type.color}55`,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
          }}
        >
          {node.type.icon}
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: node.type.color }}>{node.type.name} Agent</div>
          <div style={{ fontSize: 10, color: "#7070a0" }}>{node.id}</div>
        </div>
      </div>
      <label className="config-label">System Prompt</label>
      <textarea
        className="config-input"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        rows={7}
      />
      <button
        className="btn"
        style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
        onClick={() => onUpdatePrompt(node.id, prompt)}
      >
        Save Prompt
      </button>
    </div>
  );
}

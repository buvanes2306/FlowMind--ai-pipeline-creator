import { useState, useRef, useEffect, useCallback } from "react";
import Canvas from "./components/Canvas";
import Sidebar from "./components/Sidebar";
import RightPanel from "./components/RightPanel";
import TopBar from "./components/TopBar";
import { PRESETS, SAMPLES } from "./data/presets";
import { AGENT_TYPES } from "./data/agents";

let nodeCounter = 0;

// ── Resizable panel wrapper ───────────────────────────────────────────────────
function ResizeHandle({ onDrag, side }) {
  const dragging = useRef(false);

  const onMouseDown = (e) => {
    e.preventDefault();
    dragging.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (me) => { if (dragging.current) onDrag(me.clientX); };
    const onUp   = () => {
      dragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup",   onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup",   onUp);
  };

  return <div className={`resize-handle resize-handle-${side}`} onMouseDown={onMouseDown} />;
}

export default function App() {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [logs, setLogs] = useState([]);
  const [userInput, setUserInput] = useState(SAMPLES.feedback);
  const [pipelineName, setPipelineName] = useState("customer-feedback-v2.flow");
  const [activeTab, setActiveTab] = useState("output");
  const [maxTokens, setMaxTokens] = useState(400);
  const [temperature, setTemperature] = useState(0.4);
  const [status, setStatus] = useState("Ready");
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);   // { name, rows, columns, text_column, preview }
  const [fileResult, setFileResult] = useState(null);       // { rows_processed, new_columns, preview, message }
  const [isFileMode, setIsFileMode] = useState(false);
  const [sidebarWidth,    setSidebarWidth]    = useState(216);
  const [rightPanelWidth, setRightPanelWidth] = useState(282);
  const mainRef = useRef(null);

  const addLog = useCallback((msg) => {
    setLogs((prev) => [...prev, { time: new Date().toLocaleTimeString(), msg }]);
  }, []);

  const addNode = useCallback((typeId, x, y) => {
    const type = AGENT_TYPES.find((a) => a.id === typeId);
    if (!type) return;
    const id = "n" + ++nodeCounter;
    setNodes((prev) => [
      ...prev,
      { id, typeId, type, x, y, prompt: type.defaultPrompt, result: null, status: "idle" },
    ]);
    addLog(`Added ${type.name} agent`);
  }, [addLog]);

  const deleteNode = useCallback((id) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id));
    if (selectedNode === id) setSelectedNode(null);
    addLog(`Deleted node ${id}`);
  }, [selectedNode, addLog]);

  const updateNodePrompt = useCallback((id, prompt) => {
    setNodes((prev) => prev.map((n) => n.id === id ? { ...n, prompt } : n));
    addLog(`Updated prompt for node ${id}`);
  }, [addLog]);

  const addEdge = useCallback((from, to) => {
    setEdges((prev) => {
      if (prev.find((e) => e.from === from && e.to === to)) return prev;
      addLog(`Connected ${from} → ${to}`);
      return [...prev, { from, to }];
    });
  }, [addLog]);

  const deleteEdge = useCallback((from, to) => {
    setEdges((prev) => prev.filter((e) => !(e.from === from && e.to === to)));
    addLog(`Removed edge ${from} → ${to}`);
  }, [addLog]);

  const clearAll = useCallback((silent = false) => {
    setNodes([]);
    setEdges([]);
    setSelectedNode(null);
    setResults([]);
    if (!silent) {
      setLogs([]);
      addLog("Canvas cleared");
    }
  }, [addLog]);

  const handleNewFlow = useCallback(() => {
    clearAll(false);
    setPipelineName("untitled.flow");
    setUserInput("");
    addLog("Started a new flow");
  }, [clearAll, addLog]);

  const loadPreset = useCallback((name) => {
    clearAll(true);
    const preset = PRESETS[name];
    if (!preset) return;
    setPipelineName(preset.name);
    const ids = preset.nodes.map((n) => {
      const type = AGENT_TYPES.find((a) => a.id === n.type);
      const id = "n" + ++nodeCounter;
      return { id, typeId: n.type, type, x: n.x, y: n.y, prompt: type.defaultPrompt, result: null, status: "idle" };
    });
    setNodes(ids);
    setEdges(preset.edges.map(([fi, ti]) => ({ from: ids[fi].id, to: ids[ti].id })));
    addLog(`Loaded preset: ${name}`);
    if (name === "feedback") setUserInput(SAMPLES.feedback);
    else if (name === "code") setUserInput(SAMPLES.code);
    else setUserInput(SAMPLES.news);
  }, [clearAll, addLog]);

  const uploadFile = useCallback(async (file) => {
    const form = new FormData();
    form.append("file", file);
    addLog(`Uploading ${file.name}...`);
    try {
      const res = await fetch("http://localhost:8000/api/upload-file", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setUploadedFile(data);
      setFileResult(null);
      addLog(`Uploaded: ${data.rows} rows, detected text column: "${data.text_column}"`);
    } catch (err) {
      addLog(`Upload error: ${err.message}`);
    }
  }, [addLog]);

  const runPipelineFile = useCallback(async () => {
    if (isRunning || nodes.length === 0 || !uploadedFile) return;
    setIsRunning(true);
    setStatus("Running");
    setFileResult(null);
    addLog(`Running pipeline on file: ${uploadedFile.rows} rows...`);
    setNodes((prev) => prev.map((n) => ({ ...n, status: "running", result: null })));
    try {
      const res = await fetch("http://localhost:8000/api/run-pipeline-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: nodes.map((n) => ({ id: n.id, typeId: n.typeId, prompt: n.prompt })),
          edges,
          input_text: "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Pipeline error");
      setFileResult(data);
      setNodes((prev) => prev.map((n) => ({ ...n, status: "done", result: "done" })));
      addLog(`Done! ${data.message}`);
      setStatus("Complete");
    } catch (err) {
      setNodes((prev) => prev.map((n) => ({ ...n, status: "error" })));
      addLog(`Error: ${err.message}`);
      setStatus("Error");
    }
    setIsRunning(false);
  }, [isRunning, nodes, edges, uploadedFile, addLog]);

  const runPipeline = useCallback(async () => {
    if (isFileMode) { runPipelineFile(); return; }
    if (isRunning || nodes.length === 0 || !userInput.trim()) return;
    setIsRunning(true);
    setResults([]);
    setStatus("Running");
    
    // Determine inputs array based on batch mode
    let inputsToProcess = [];
    if (isBatchMode) {
      inputsToProcess = userInput.split("\n").map(s => s.trim()).filter(s => s.length > 0);
      if (inputsToProcess.length === 0) {
        setIsRunning(false);
        setStatus("Ready");
        addLog("No valid inputs for batch mode.");
        return;
      }
      addLog(`Pipeline started (Batch Mode): ${inputsToProcess.length} items, ${nodes.length} agents`);
    } else {
      inputsToProcess = [userInput];
      addLog(`Pipeline started: ${nodes.length} agents`);
    }

    // Topological sort
    const visited = new Set();
    const order = [];
    const visit = (id) => {
      if (visited.has(id)) return;
      visited.add(id);
      edges.filter((e) => e.to === id).forEach((e) => visit(e.from));
      order.push(id);
    };
    nodes.map((n) => n.id).forEach(visit);

    let batchCount = 1;
    for (const currentInput of inputsToProcess) {
       if (isBatchMode) {
         addLog(`--- Processing Batch Item ${batchCount}/${inputsToProcess.length} ---`);
       }

       // Reset states for this run
       setNodes((prev) => prev.map((n) => ({ ...n, status: "idle", result: null })));

       let context = currentInput;
       for (const nodeId of order) {
         const node = nodes.find((n) => n.id === nodeId);
         if (!node) continue;

         setNodes((prev) => prev.map((n) => n.id === nodeId ? { ...n, status: "running" } : n));
         setStatus(`Running ${node.type.name}...`);
         addLog(`Running ${node.type.name}...`);

         try {
           const res = await fetch("http://localhost:8000/api/run-agent", {
             method: "POST",
             headers: { "Content-Type": "application/json" },
             body: JSON.stringify({
               prompt: node.prompt,
               context,
               original_input: currentInput,
               agent_type: node.typeId,
               max_tokens: maxTokens,
               temperature,
             }),
           });
           const data = await res.json();
           if (!res.ok) throw new Error(data.detail || "API Error");
           const result = data.result;
           context = result;
           setNodes((prev) => prev.map((n) => n.id === nodeId ? { ...n, status: "done", result } : n));
           setResults((prev) => [...prev, {
             node, result,
             originalInput: currentInput,
             batchIndex: isBatchMode ? batchCount : null,
             confidenceTier: data.confidence_tier || null,
             healed: data.healed || false,
           }]);
           addLog(`✓ ${node.type.name} complete${data.healed ? " 🔁 auto-corrected" : ""}${data.confidence_tier ? ` [${data.confidence_tier}]` : ""}`);
           await new Promise((r) => setTimeout(r, 200));
         } catch (err) {
           setNodes((prev) => prev.map((n) => n.id === nodeId ? { ...n, status: "error" } : n));
           addLog(`✗ ${node.type.name} error: ${err.message}`);
           break;
         }
       }
       batchCount++;
    }

    setIsRunning(false);
    setStatus("Complete");
    addLog("Pipeline complete ✓");
  }, [isRunning, nodes, edges, userInput, maxTokens, temperature, isBatchMode, addLog]);

  const exportFlow = useCallback(() => {
    const data = {
      name: pipelineName,
      nodes: nodes.map((n) => ({ id: n.id, type: n.typeId, x: n.x, y: n.y, prompt: n.prompt })),
      edges,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = pipelineName.replace(".flow", "") + ".flow.json";
    a.click();
    addLog("Pipeline exported");
  }, [pipelineName, nodes, edges, addLog]);

  // Load default preset on mount
  useEffect(() => { loadPreset("feedback"); }, []);
  // sync file mode run
  useEffect(() => {
    if (isFileMode && uploadedFile) addLog("File mode ON — click Run Pipeline to process file");
  }, [isFileMode]);

  return (
    <div className="app">
      <TopBar
        pipelineName={pipelineName}
        setPipelineName={setPipelineName}
        isRunning={isRunning}
        status={status}
        onRun={runPipeline}
        onClear={clearAll}
        onExport={exportFlow}
        onNewFlow={handleNewFlow}
        nodeCount={nodes.length}
      />
      <div className="main-layout" ref={mainRef}>
        {/* LEFT PANEL */}
        <div style={{ width: sidebarWidth, flexShrink: 0, position: "relative", display: "flex" }}>
          <Sidebar
            onAddNode={addNode}
            onLoadPreset={loadPreset}
            nodeCount={nodes.length}
            edgeCount={edges.length}
            width={sidebarWidth}
          />
          <ResizeHandle
            side="right"
            onDrag={(clientX) => {
              const rect = mainRef.current.getBoundingClientRect();
              const w = clientX - rect.left;
              setSidebarWidth(Math.min(400, Math.max(140, w)));
            }}
          />
        </div>

        {/* CANVAS */}
        <Canvas
          nodes={nodes}
          edges={edges}
          selectedNode={selectedNode}
          onSelectNode={setSelectedNode}
          onDeleteNode={deleteNode}
          onMoveNode={(id, x, y) =>
            setNodes((prev) => prev.map((n) => n.id === id ? { ...n, x, y } : n))
          }
          onAddEdge={addEdge}
          onDeleteEdge={deleteEdge}
          onDropAgent={addNode}
        />

        {/* RIGHT PANEL */}
        <div style={{ width: rightPanelWidth, flexShrink: 0, position: "relative", display: "flex" }}>
          <ResizeHandle
            side="left"
            onDrag={(clientX) => {
              const rect = mainRef.current.getBoundingClientRect();
              const w = rect.right - clientX;
              setRightPanelWidth(Math.min(500, Math.max(200, w)));
            }}
          />
          <RightPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            selectedNode={selectedNode ? nodes.find((n) => n.id === selectedNode) : null}
            results={results}
            logs={logs}
            userInput={userInput}
            onUserInputChange={setUserInput}
            isBatchMode={isBatchMode}
            setIsBatchMode={setIsBatchMode}
            maxTokens={maxTokens}
            onMaxTokensChange={setMaxTokens}
            temperature={temperature}
            onTemperatureChange={setTemperature}
            onUpdatePrompt={updateNodePrompt}
            onSetSample={(type) => setUserInput(SAMPLES[type] || SAMPLES.feedback)}
            isFileMode={isFileMode}
            setIsFileMode={setIsFileMode}
            uploadedFile={uploadedFile}
            fileResult={fileResult}
            onUploadFile={uploadFile}
            width={rightPanelWidth}
          />
        </div>
      </div>
    </div>
  );
}

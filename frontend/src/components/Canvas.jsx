import { useRef, useState, useEffect, useCallback } from "react";
import AgentNode from "./AgentNode";

const MIN_SCALE = 0.2;
const MAX_SCALE = 2.5;
const SCALE_STEP = 0.1;

export default function Canvas({ nodes, edges, selectedNode, onSelectNode, onDeleteNode, onMoveNode, onAddEdge, onDeleteEdge, onDropAgent }) {
  const wrapRef  = useRef(null);
  const svgRef   = useRef(null);

  const [connectingFrom, setConnectingFrom] = useState(null);
  const [mousePos,       setMousePos]       = useState({ x: 0, y: 0 });
  const [portPositions,  setPortPositions]  = useState({});

  // ── Viewport transform ────────────────────────────────────────────────────
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  // Keep a ref in sync so event handlers always read the latest value
  const transformRef = useRef(transform);
  useEffect(() => { transformRef.current = transform; }, [transform]);

  const isPanning  = useRef(false);
  const panStart   = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });
  const spaceDown  = useRef(false);
  const connectRef = useRef(null); // mirrors connectingFrom for mouseup handler

  useEffect(() => { connectRef.current = connectingFrom; }, [connectingFrom]);

  // Space key → pan cursor
  useEffect(() => {
    const dn = (e) => {
      if (e.code === "Space" && e.target.tagName !== "TEXTAREA" && e.target.tagName !== "INPUT") {
        e.preventDefault();
        spaceDown.current = true;
        if (wrapRef.current) wrapRef.current.style.cursor = "grab";
      }
    };
    const up = (e) => {
      if (e.code === "Space") {
        spaceDown.current = false;
        if (wrapRef.current) wrapRef.current.style.cursor = "";
      }
    };
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup",   up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  // Scroll → zoom toward cursor
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? SCALE_STEP : -SCALE_STEP;
    setTransform((prev) => {
      const next  = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(prev.scale + delta).toFixed(2)));
      const rect  = wrapRef.current.getBoundingClientRect();
      const mx    = e.clientX - rect.left;
      const my    = e.clientY - rect.top;
      const ratio = next / prev.scale;
      return { scale: next, x: mx - ratio * (mx - prev.x), y: my - ratio * (my - prev.y) };
    });
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  // ── Port positions — read real DOM, convert screen → world ────────────────
  const updatePortPositions = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    const { x: tx, y: ty, scale } = transformRef.current;
    const positions = {};
    nodes.forEach((node) => {
      const outEl = document.getElementById(`port-out-${node.id}`);
      const inEl  = document.getElementById(`port-in-${node.id}`);
      if (outEl) {
        const r = outEl.getBoundingClientRect();
        positions[`out-${node.id}`] = {
          x: (r.left + r.width  / 2 - wrapRect.left - tx) / scale,
          y: (r.top  + r.height / 2 - wrapRect.top  - ty) / scale,
        };
      }
      if (inEl) {
        const r = inEl.getBoundingClientRect();
        positions[`in-${node.id}`] = {
          x: (r.left + r.width  / 2 - wrapRect.left - tx) / scale,
          y: (r.top  + r.height / 2 - wrapRect.top  - ty) / scale,
        };
      }
    });
    setPortPositions(positions);
  }, [nodes]);

  useEffect(() => { updatePortPositions(); }, [nodes, transform, updatePortPositions]);

  // ── Mouse handlers ────────────────────────────────────────────────────────
  const handleMouseDown = useCallback((e) => {
    const isMiddle    = e.button === 1;
    const isSpaceLeft = e.button === 0 && spaceDown.current;
    if (!isMiddle && !isSpaceLeft) return;
    e.preventDefault();
    isPanning.current = true;
    const t = transformRef.current;
    panStart.current  = { mx: e.clientX, my: e.clientY, tx: t.x, ty: t.y };
    if (wrapRef.current) wrapRef.current.style.cursor = "grabbing";
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (isPanning.current) {
      const dx = e.clientX - panStart.current.mx;
      const dy = e.clientY - panStart.current.my;
      setTransform((prev) => ({ ...prev, x: panStart.current.tx + dx, y: panStart.current.ty + dy }));
    }
    if (connectRef.current) {
      const rect  = wrapRef.current.getBoundingClientRect();
      const { x: tx, y: ty, scale } = transformRef.current;
      setMousePos({
        x: (e.clientX - rect.left - tx) / scale,
        y: (e.clientY - rect.top  - ty) / scale,
      });
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    if (isPanning.current) {
      isPanning.current = false;
      if (wrapRef.current) wrapRef.current.style.cursor = spaceDown.current ? "grab" : "";
    }
    // Only cancel connecting if mouseup was NOT on a port-in
    // (port-in calls onEndConnect first via stopPropagation, then we clear)
    setConnectingFrom(null);
  }, []);

  const handleCanvasClick = (e) => {
    if (e.target === wrapRef.current) onSelectNode(null);
  };

  // ── Drop ──────────────────────────────────────────────────────────────────
  const handleDragOver = (e) => e.preventDefault();

  const handleDrop = (e) => {
    e.preventDefault();
    const typeId = e.dataTransfer.getData("agentType");
    if (!typeId) return;
    const rect  = wrapRef.current.getBoundingClientRect();
    const { x: tx, y: ty, scale } = transformRef.current;
    const wx = (e.clientX - rect.left - tx) / scale - 94;
    const wy = (e.clientY - rect.top  - ty) / scale - 60;
    onDropAgent(typeId, Math.max(0, wx), Math.max(0, wy));
  };

  // ── Zoom controls ─────────────────────────────────────────────────────────
  const zoomIn    = () => setTransform((p) => ({ ...p, scale: Math.min(MAX_SCALE, +(p.scale + SCALE_STEP).toFixed(2)) }));
  const zoomOut   = () => setTransform((p) => ({ ...p, scale: Math.max(MIN_SCALE, +(p.scale - SCALE_STEP).toFixed(2)) }));
  const zoomReset = () => setTransform({ x: 0, y: 0, scale: 1 });

  const cubicPath = (x1, y1, x2, y2) => {
    const cx = (x1 + x2) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
  };

  return (
    <div
      ref={wrapRef}
      className="canvas-wrap"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onClick={handleCanvasClick}
    >
      {/* Zoom controls */}
      <div className="canvas-controls">
        <button className="canvas-ctrl-btn" onClick={zoomIn}    title="Zoom in">+</button>
        <span   className="canvas-ctrl-scale">{Math.round(transform.scale * 100)}%</span>
        <button className="canvas-ctrl-btn" onClick={zoomOut}   title="Zoom out">−</button>
        <button className="canvas-ctrl-btn canvas-ctrl-reset" onClick={zoomReset} title="Reset view">⊙</button>
      </div>

      <div className="canvas-pan-hint">Scroll to zoom · Space+drag or middle-mouse to pan</div>

      {/* Transformed world */}
      <div
        className="canvas-world"
        style={{ transform: `translate(${transform.x}px,${transform.y}px) scale(${transform.scale})` }}
      >
        {/* SVG — world space, so coordinates match node.x/y directly */}
        <svg
          ref={svgRef}
          className="edges-svg"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible", zIndex: 5 }}
        >
          <defs>
            <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="rgba(167,139,250,0.8)" />
            </marker>
          </defs>

          {edges.map((edge) => {
            const from = portPositions[`out-${edge.from}`];
            const to   = portPositions[`in-${edge.to}`];
            if (!from || !to) return null;
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={cubicPath(from.x, from.y, to.x, to.y)}
                className="edge"
                markerEnd="url(#arrowhead)"
                style={{ pointerEvents: "stroke", cursor: "pointer" }}
                onClick={() => onDeleteEdge(edge.from, edge.to)}
              />
            );
          })}

          {/* Temp edge while dragging from a port */}
          {connectingFrom && portPositions[`out-${connectingFrom}`] && (
            <path
              d={cubicPath(
                portPositions[`out-${connectingFrom}`].x,
                portPositions[`out-${connectingFrom}`].y,
                mousePos.x, mousePos.y
              )}
              className="edge-temp"
            />
          )}
        </svg>

        {nodes.map((node) => (
          <AgentNode
            key={node.id}
            node={node}
            isSelected={selectedNode === node.id}
            onSelect={() => onSelectNode(node.id)}
            onDelete={() => onDeleteNode(node.id)}
            onMove={(x, y) => { onMoveNode(node.id, x, y); setTimeout(updatePortPositions, 10); }}
            onStartConnect={() => setConnectingFrom(node.id)}
            onEndConnect={(fromId) => {
              if (fromId && fromId !== node.id) onAddEdge(fromId, node.id);
              setConnectingFrom(null);
            }}
            connectingFrom={connectingFrom}
            wrapRef={wrapRef}
            transform={transform}
          />
        ))}
      </div>

      {nodes.length === 0 && (
        <div className="canvas-hint">
          <div className="hint-icon">⬡</div>
          <h3>Drag agents here</h3>
          <p>Build your AI pipeline visually</p>
        </div>
      )}
    </div>
  );
}

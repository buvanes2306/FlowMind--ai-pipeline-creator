# ⬡ FlowMind AI — No-Code AI Agent Workflow Builder

A visual drag-and-drop platform for building multi-agent AI pipelines — no coding required.

![FlowMind Screenshot](docs/screenshot.png)

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Python 3.10+
- An [Anthropic API key](https://console.anthropic.com/)

---

### 1. Clone / Extract the project

```bash
cd flowmind
```

---

### 2. Backend Setup (FastAPI)

```bash
cd backend

# Create a virtual environment
python -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set your API key
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY

# Start the backend
uvicorn main:app --reload --port 8000
```

The API will be running at: **http://localhost:8000**  
API docs at: **http://localhost:8000/docs**

---

### 3. Frontend Setup (React + Vite)

Open a new terminal:

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open your browser at: **http://localhost:3000**

---

## 🎯 How to Use

### Building a Pipeline

1. **Drag** agent blocks from the left sidebar onto the canvas
2. **Connect** agents by dragging from the purple output port → teal input port
3. **Configure** each agent by clicking it (edit the system prompt in the Config tab)
4. **Enter** your input text in the right panel
5. **Run** the pipeline with the ▶ Run Pipeline button

### Presets

Four ready-to-run pipelines are included:

| Preset | Use Case |
|--------|----------|
| 💬 Feedback Analyzer | Customer review → Sentiment + Summary + Action |
| 🔬 Research Pipeline | Article → Keywords + Summary + Report |
| 💻 Code Review | Code snippet → Classification + Issues + Suggestions |
| 📰 Fake News Detector | Article → Classification + Sentiment + Verdict |

### Agent Types

| Agent | Badge | Purpose |
|-------|-------|---------|
| Input | IN | Entry point — cleans raw input |
| Preprocess | PRE | Normalizes text for NLP |
| Sentiment | NLP | Detects emotion & confidence |
| Summary | LLM | Condenses to key points |
| Keywords | NLP | Extracts important topics |
| Classifier | ML | Categorizes input text |
| Decision | AI | Suggests next actions |
| Output | OUT | Formats final report |

---

## 🏗️ Architecture

```
flowmind/
├── frontend/               # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx         # Root component & state
│   │   ├── components/
│   │   │   ├── TopBar.jsx      # Header with run/export controls
│   │   │   ├── Sidebar.jsx     # Agent palette + presets
│   │   │   ├── Canvas.jsx      # Drag-drop canvas + SVG edges
│   │   │   ├── AgentNode.jsx   # Individual node component
│   │   │   └── RightPanel.jsx  # Output/Config/Logs tabs
│   │   ├── data/
│   │   │   ├── agents.js       # Agent type definitions + prompts
│   │   │   └── presets.js      # Preset pipelines + sample text
│   │   └── index.css           # Dark theme styles
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                # Python FastAPI server
│   ├── main.py             # API endpoints
│   ├── requirements.txt
│   └── .env.example
│
└── README.md
```

### Tech Stack

**Frontend:**
- React 18 (hooks, no external state library)
- Vite (fast dev server + bundler)
- SVG for edge rendering
- Custom drag-and-drop (no library dependencies)

**Backend:**
- FastAPI (async Python API)
- Anthropic SDK (claude-sonnet-4)
- Pydantic (request validation)
- Uvicorn (ASGI server)

**AI Layer:**
- Claude claude-sonnet-4-20250514
- Sequential pipeline execution (topological sort)
- Per-agent system prompts
- Context passing between agents

---

## ⚙️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| GET | `/health` | Status |
| POST | `/api/run-agent` | Run a single agent |
| POST | `/api/run-pipeline` | Run full pipeline |
| GET | `/api/agent-types` | List agent definitions |

### Run Agent Request
```json
{
  "prompt": "System prompt for this agent...",
  "context": "Output from previous agent",
  "original_input": "The user's original text",
  "max_tokens": 400,
  "temperature": 0.4
}
```

---

## 🔧 Advanced Features

### Customizing Agent Prompts
Click any node on the canvas → switch to the **Config** tab → edit the system prompt.  
Prompts support:
- Structured JSON output (for sentiment/keyword agents)
- Custom output formats
- Any instruction you'd give Claude

### Exporting Pipelines
Click **↑ Export** to save your pipeline as a `.flow.json` file you can re-import later.

### Adjusting Model Settings
In the Config tab, you can tune:
- **Max tokens** per agent (100–1000)
- **Temperature** (0.0 = deterministic, 1.0 = creative)
- **Execution mode** (sequential / parallel)

---

## 🧠 AI/ML Concepts Demonstrated

- **LLM Pipelines** — chaining multiple Claude calls
- **Prompt Engineering** — custom system prompts per agent
- **NLP** — sentiment analysis, keyword extraction, classification
- **Agent Frameworks** — autonomous agents passing context
- **Workflow Orchestration** — topological sort execution order
- **Structured Outputs** — JSON-formatted agent responses

---

## 🌟 Example Output

Input: *"Package hasn't arrived after 7 days, customer service didn't help"*

```
Input Agent:      Package not arrived 7 days. CS unhelpful.
Sentiment Agent:  {"sentiment":"Negative","confidence":94,"emotions":["frustrated","disappointed"]}
Summary Agent:    Customer experienced delayed delivery (7 days) with unresponsive support.
Decision Agent:   ACTION: Escalate to logistics + offer 20% discount
                  REASON: High frustration, dual failure points
                  PRIORITY: High
```

---

## 📄 License

MIT License — free to use, modify, and distribute.

Built as an AI/ML portfolio project demonstrating multi-agent LLM orchestration.
"# FlowMind--ai-pipeline-creator" 

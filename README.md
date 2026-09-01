# ⬡ FlowMind AI — No-Code AI Agent Workflow Builder

A visual drag-and-drop platform for building multi-agent AI pipelines — no coding required.

![FlowMind Screenshot](docs/screenshot.png)

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Python 3.10+
- (Optional) GPU + CUDA for faster local model inference when using large transformer models

> Note: This project runs using local HuggingFace transformer models by default. No cloud API keys are required to run the repository as provided.

---

### 1. Clone the project

```bash
git clone https://github.com/buvanes2306/FlowMind--ai-pipeline-creator.git
cd FlowMind--ai-pipeline-creator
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

# (Optional) copy .env.example to .env to customize ports
cp .env.example .env
# .env.example notes that the backend uses local HuggingFace models by default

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

# If you prefer the frontend on port 3000, set the env var before running:
# On macOS/Linux:
#   export VITE_PORT=3000
# On Windows (PowerShell):
#   $env:VITE_PORT = 3000

# Start the dev server
npm run dev
```

Vite will print the dev URL (default is http://localhost:5173). If you set VITE_PORT=3000 (as shown above) the app will be available at http://localhost:3000.

---

## 🎯 How to Use

### Building a Pipeline

1. Drag agent blocks from the left sidebar onto the canvas
2. Connect agents by dragging from the purple output port → teal input port
3. Configure each agent by clicking it (edit the system prompt in the Config tab)
4. Enter your input text in the right panel or upload a CSV/Excel/JSON file
5. Run the pipeline with the ▶ Run Pipeline button

### Presets

Four ready-to-run pipelines are included (see `frontend/src/data/presets.js`):
- Feedback Analyzer — customer review → sentiment + summary + action
- Research Pipeline — article → keywords + summary + report
- Code Review — code snippet → classification + issues + suggestions
- Fake News Detector — article → classification + sentiment + verdict

### Agent Types

- Input / IN — Entry point — cleans raw input
- Preprocess / PRE — Normalizes text for NLP
- Sentiment / NLP — Detects emotion & confidence (local HF model)
- Summary / LLM — Condenses to key points
- Keywords / NLP — Extracts important topics
- Classifier / ML — Categorizes input text (zero-shot classifier)
- Decision / AI — Suggests next actions using rule-based + prompt-guided logic
- Output / OUT — Formats final report

---

## 🏗️ Architecture

```
flowmind/
├── frontend/               # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx         # Root component & state
│   │   ├── components/     # UI components (TopBar, Sidebar, Canvas, AgentNode, RightPanel)
│   │   ├── data/           # agents.js (prompts) and presets.js (example flows)
│   │   └── index.css       # Theme styles
│   ├── package.json
│   └── vite.config.js
│
├── backend/                # Python FastAPI server
│   ├── main.py             # API endpoints, pipeline execution, model loading
│   ├── requirements.txt
│   └── .env.example
│
└── README.md
```

### How it fits together
The frontend builds a JSON pipeline (nodes + edges) and calls backend endpoints (`/api/run-agent`, `/api/run-pipeline`, `/api/run-pipeline-file`, `/api/agent-types`). The backend loads HuggingFace `transformers` pipelines (sentiment and zero-shot classification by default), processes uploaded files with pandas, runs each node in topological order, and produces new DataFrame columns and downloadable results.

## How to run it (summary)
1. Start backend (see steps above) — default: http://localhost:8000
2. Start frontend (see steps above) — Vite dev server (port printed by Vite or set VITE_PORT)
3. Open the frontend and use the UI to design and run pipelines or upload files to `POST /api/upload-file` then `POST /api/run-pipeline-file`.

---

## ⚙️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/`                 | Health check |
| GET    | `/health`           | Status |
| POST   | `/api/upload-file`  | Upload CSV / Excel / JSON for batch processing |
| POST   | `/api/run-agent`    | Run a single agent on plain text |
| POST   | `/api/run-pipeline` | Run a pipeline on a single text input |
| POST   | `/api/run-pipeline-file` | Run a pipeline across an uploaded file |
| GET    | `/api/agent-types`  | List agent definitions |

---

## AI / Models and Notes
- Default local models used in `backend/main.py`:
  - Sentiment: `distilbert-base-uncased-finetuned-sst-2-english` (HuggingFace pipeline)
  - Zero-shot classification: `facebook/bart-large-mnli` (HuggingFace pipeline)
- The backend implements a mix of model-based and rule-based logic (classification with "self-heal" fallback, intent-based field inference, and a rule/action map for decision outputs).

Optional: Anthropic / Claude
- The README previously referenced Anthropic/Claude. That is not required to run this repository. If you want to run the frontend/backend against an Anthropic cloud model instead of local HuggingFace models, you'll need to modify `backend/main.py` to call the Anthropic SDK and provide `ANTHROPIC_API_KEY` in an env file — this integration is not included by default.

---

## 🔧 Advanced Features
- Customize agent prompts in `frontend/src/data/agents.js` — prompts drive how each agent formats output.
- Export / Import pipeline flows via `.flow.json` (Export button in UI).
- Tunable model settings per-node: max tokens, temperature, and execution mode (sequential / parallel).

---

## 🌟 Example Output

Input: *"Package hasn't arrived after 7 days, customer service didn't help"*

```
Input Agent:      Package not arrived 7 days. CS unhelpful.
Sentiment Agent:  {"sentiment":"Negative","confidence":94}
Summary Agent:    Customer experienced delayed delivery (7 days) with unresponsive support.
Decision Agent:   ACTION: Escalate to logistics + offer 20% discount
                  REASON: High frustration, dual failure points
                  PRIORITY: High
```

---

## 📄 License

MIT License — free to use, modify, and distribute.

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from transformers import pipeline
import json, logging, os, io
import pandas as pd

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("flowmind")

app = FastAPI(title="FlowMind AI API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Load models ───────────────────────────────────────────────────────────────
print("Loading HuggingFace models...")
_sentiment  = pipeline("sentiment-analysis",      model="distilbert-base-uncased-finetuned-sst-2-english")
_classifier = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")
print("Models ready")

CATEGORIES = ["Technical Issue", "Billing", "Feature Request", "Complaint", "Praise", "General Inquiry", "Bug Report"]

# In-memory store for the uploaded + processed file
_store: dict = {}


# Confidence thresholds
_CONF_HIGH       = 75   # trust result fully
_CONF_MEDIUM     = 50   # acceptable, flag it
_CONF_LOW        = 35   # trigger self-heal

# Broader fallback labels used during self-heal retry
_FALLBACK_CATS = ["Issue", "Request", "Feedback", "Positive", "Negative"]


# ── Helpers ───────────────────────────────────────────────────────────────────
def _confidence_tier(conf: int) -> str:
    if conf >= _CONF_HIGH:   return "HIGH"
    if conf >= _CONF_MEDIUM: return "MEDIUM"
    if conf >= _CONF_LOW:    return "LOW"
    return "UNCERTAIN"


def _sentiment_on(text: str) -> tuple[str, int]:
    r = _sentiment(str(text)[:512])[0]
    return r["label"].capitalize(), round(r["score"] * 100)


def _classify_on(text: str) -> tuple[str, int]:
    r = _classifier(str(text)[:512], candidate_labels=CATEGORIES)
    return r["labels"][0], round(r["scores"][0] * 100)


def _classify_with_healing(text: str) -> tuple[str, int, bool]:
    """
    Run classification. If confidence is below LOW threshold, retry with
    broader fallback categories (self-heal). Returns (category, confidence, was_healed).
    """
    cat, conf = _classify_on(text)
    if conf >= _CONF_LOW:
        return cat, conf, False

    # ── Self-heal: retry with broader labels ──────────────────────────────────
    logger.info("Self-healing: conf=%d%% for '%s', retrying with fallback labels", conf, cat)
    r2 = _classifier(str(text)[:512], candidate_labels=_FALLBACK_CATS)
    cat2, conf2 = r2["labels"][0], round(r2["scores"][0] * 100)

    # Map broad fallback back to a proper CATEGORIES label
    _fallback_map = {
        "Issue":    "Technical Issue",
        "Request":  "Feature Request",
        "Feedback": "General Inquiry",
        "Positive": "Praise",
        "Negative": "Complaint",
    }
    healed_cat = _fallback_map.get(cat2, cat2)
    logger.info("Self-heal result: %s (%d%%)", healed_cat, conf2)
    return healed_cat, conf2, True


def _preprocess(text: str) -> str:
    return " ".join(str(text).split())[:300]


def _summarize(text: str) -> str:
    sentences = str(text).replace("!", ".").replace("?", ".").split(".")
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    return ". ".join(sentences[:2]) + "." if sentences else str(text)[:150]


def _parse_prompt_fields(prompt: str) -> list[str]:
    """Extract output field names ONLY from the OUTPUT FORMAT block of a prompt."""
    import re
    # Find explicit OUTPUT FORMAT / RETURN ONLY / RETURN OUTPUT block
    block = re.search(
        r'(?:OUTPUT\s+FORMAT|RETURN\s+(?:ONLY|OUTPUT)|Return\s+(?:output|ONLY)).*?\n(.*?)(?:\Z)',
        prompt, re.IGNORECASE | re.DOTALL
    )
    source = block.group(1) if block else ""
    # Match lines: FIELDNAME: <placeholder or value> — NOT numbered list items
    return re.findall(r'^([A-Z][A-Za-z]+):\s*(?:[<\[\w])', source, re.MULTILINE)


# ── Rule-based action engine (grounded in actual user text) ───────────────────
_ACTION_RULES: list[tuple[list[str], str]] = [
    (["laptop", "computer", "pc", "overheating", "shutdown", "screen", "keyboard", "battery"],
     "Schedule a laptop/device diagnostic at an authorized service center and arrange technician inspection"),
    (["phone", "mobile", "smartphone", "iphone", "android", "charging", "camera"],
     "Book a mobile device repair appointment at an authorized service center"),
    (["refund", "money back", "charge", "overcharged", "double charged", "wrong amount"],
     "Initiate refund process through the billing department and confirm resolution within 24 hours"),
    (["invoice", "bill", "payment", "subscription", "plan"],
     "Review billing records, correct the discrepancy, and notify the customer with updated invoice"),
    (["login", "password", "account", "access", "locked", "sign in", "authentication"],
     "Reset account credentials and verify identity through secure authentication flow"),
    (["slow", "lag", "performance", "crash", "freeze", "not responding", "hang"],
     "Assign a technical engineer to diagnose performance issues and apply hotfix or patch"),
    (["bug", "error", "broken", "not working", "issue", "problem", "fail"],
     "Log issue in the engineering tracker, assign to on-call developer, and deploy fix within SLA"),
    (["delivery", "shipping", "package", "order", "dispatch", "courier"],
     "Contact logistics team to trace the shipment and provide customer with updated delivery timeline"),
    (["rude", "staff", "agent", "representative", "service", "support", "unhelpful"],
     "Escalate to customer experience manager and arrange a follow-up call with the customer"),
    (["feature", "request", "add", "improve", "suggestion", "enhancement"],
     "Log feature request in the product backlog and send acknowledgment with estimated review timeline"),
    (["great", "excellent", "amazing", "love", "happy", "satisfied", "thank"],
     "Forward positive feedback to the relevant team and log for NPS/CSAT reporting"),
]


def _rule_action(user_text: str, cat: str) -> str | None:
    """Match user text against keyword rules. Returns specific action or None."""
    t = user_text.lower()
    for keywords, action in _ACTION_RULES:
        if any(kw in t for kw in keywords):
            return action
    return None


def _build_action(user_text: str, prompt: str, cat: str, sent: str) -> str:
    """Rule-first, then prompt-hint, then category default."""
    # 1. Try grounding in actual user text
    rule = _rule_action(user_text, cat)
    if rule:
        return rule
    # 2. Try prompt context hints
    p = prompt.lower()
    if "repair" in p or "replacement" in p:
        return f"Schedule a service/repair appointment for the reported {cat} issue"
    if "refund" in p or "compensation" in p:
        return f"Initiate refund or compensation process to resolve the {cat} complaint"
    if "technical" in p or "troubleshoot" in p:
        return f"Assign a technical support specialist to diagnose and resolve the {cat} issue"
    # 3. Category-aware fallback
    return {
        "Complaint":       "Escalate to senior support team and offer resolution within SLA",
        "Technical Issue": "Assign a technical engineer to diagnose and fix the reported issue",
        "Billing":         "Review billing records and issue a correction or refund if applicable",
        "Bug Report":      "Log in issue tracker and assign to engineering team for hotfix",
        "Feature Request": "Add to product backlog and notify requester of estimated timeline",
        "Praise":          "Forward to relevant team and log for performance reporting",
        "General Inquiry": "Respond with detailed information within 1 business day",
    }.get(cat, f"Investigate and resolve the {cat} issue with the appropriate team")


# Keywords that signal which output fields the user wants in free-form prompts
_INTENT_KEYWORDS = {
    "ACTION":         ["action", "what to do", "do next", "step", "task", "todo", "fix"],
    "REASON":         ["reason", "why", "justif", "because", "explain", "cause"],
    "PRIORITY":       ["priority", "urgent", "important", "critical", "level"],
    "TIMEFRAME":      ["time", "when", "deadline", "timeline", "how long", "schedule"],
    "CORRECTNESS":    ["correct", "accurate", "right", "valid", "yes/no", "true"],
    "CONFIDENCE":     ["confidence", "sure", "certain", "percent", "score"],
    "CATEGORY":       ["category", "type", "kind", "class", "topic"],
    "SENTIMENT":      ["sentiment", "emotion", "feeling", "tone", "mood"],
    "RECOMMENDATION": ["recommend", "suggest", "advice", "proposal"],
    "STATUS":         ["status", "state", "open", "closed"],
    "SEVERITY":       ["severity", "serious", "impact", "danger"],
}


def _infer_fields_from_intent(prompt: str) -> list[str]:
    p = prompt.lower()
    matched = [f for f, kws in _INTENT_KEYWORDS.items() if any(kw in p for kw in kws)]
    for must in ("ACTION", "REASON"):
        if must not in matched:
            matched.insert(0, must)
    return matched


def _apply_prompt_to_decision(prompt: str, cat: str, conf: int, sent: str,
                               user_text: str = "", healed: bool = False) -> str:
    """Fully context-grounded decision output. Separates instruction from schema."""
    tier      = _confidence_tier(conf)
    priority  = "High" if conf > 70 or sent == "Negative" else ("Medium" if conf > _CONF_MEDIUM else "Low")
    timeframe = {"High": "Within 24 hours", "Medium": "Within 48 hours", "Low": "Within 3 days"}[priority]
    correct   = "yes" if conf >= _CONF_MEDIUM else "no"
    action    = _build_action(user_text, prompt, cat, sent)
    reason    = (
        f"{cat} detected with {conf}% confidence [{tier}]; sentiment is {sent} — immediate attention required"
        if priority == "High"
        else f"{cat} identified with {conf}% confidence [{tier}]; standard resolution process applies"
    )

    field_map = {
        "ACTION":         action,
        "REASON":         reason,
        "PRIORITY":       priority,
        "TIMEFRAME":      timeframe,
        "CORRECTNESS":    correct,
        "CONFIDENCE":     f"{conf}% [{tier}]",
        "CATEGORY":       cat,
        "SENTIMENT":      sent,
        "RECOMMENDATION": f"Escalate {cat} to support team",
        "STATUS":         "Open",
        "SEVERITY":       priority,
    }

    # Schema: try OUTPUT FORMAT block first, then intent inference
    fields = _parse_prompt_fields(prompt) or _infer_fields_from_intent(prompt)
    return "\n".join(f"{f}: {field_map.get(f.upper(), 'N/A')}" for f in fields)


def _apply_prompt_to_summary(prompt: str, text: str) -> str:
    """Use prompt instructions to guide summary style."""
    sentences = str(text).replace("!", ".").replace("?", ".").split(".")
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    # Check if prompt asks for bullet points
    if "bullet" in prompt.lower() or "point" in prompt.lower():
        return "\n".join(f"• {s}." for s in sentences[:3])
    # Check if prompt asks for one sentence
    if "one sentence" in prompt.lower() or "single" in prompt.lower():
        return sentences[0] + "." if sentences else text[:100]
    # Default: 2 sentences
    return ". ".join(sentences[:2]) + "." if sentences else text[:150]


def _detect_text_column(df: pd.DataFrame) -> str:
    preferred = ["text", "comment", "feedback", "review", "message", "description", "content", "body"]
    cols_lower = {c.lower(): c for c in df.columns}
    for p in preferred:
        if p in cols_lower:
            return cols_lower[p]
    str_cols = df.select_dtypes(include="object").columns.tolist()
    if not str_cols:
        raise ValueError("No text columns found in file")
    return max(str_cols, key=lambda c: df[c].astype(str).str.len().mean())


def _process_df(df: pd.DataFrame, nodes: list) -> pd.DataFrame:
    """
    nodes = [{typeId, prompt}, ...] in pipeline order.
    Each node's prompt drives how that agent formats its output.
    """
    result = df.copy()
    text_col = _detect_text_column(df)
    logger.info("Processing column: %s  rows: %d", text_col, len(df))

    for node in nodes:
        t      = node.get("typeId", "")
        prompt = node.get("prompt", "")

        if t == "preproc":
            result["Preprocessed_Text"] = result[text_col].apply(_preprocess)
            text_col = "Preprocessed_Text"

        elif t == "sentiment":
            labels, scores = [], []
            for val in result[text_col]:
                lbl, sc = _sentiment_on(val)
                labels.append(lbl)
                scores.append(sc)
            result["Sentiment"] = labels
            result["Sentiment_Score_%"] = scores

        elif t == "summary":
            result["Summary"] = result[text_col].apply(
                lambda v: _apply_prompt_to_summary(prompt, v)
            )

        elif t in ("classify", "keywords"):
            cats, confs, heals = [], [], []
            for val in result[text_col]:
                cat, conf, healed = _classify_with_healing(val)
                cats.append(cat)
                confs.append(conf)
                heals.append(healed)
            result["Category"]              = cats
            result["Category_Confidence_%"] = confs
            result["Confidence_Tier"]       = [_confidence_tier(c) for c in confs]
            result["Auto_Corrected"]        = heals

        elif t == "decision":
            def make_decision(row, _prompt=prompt, _text_col=text_col):
                cat      = row.get("Category", "General Inquiry")
                conf     = int(row.get("Category_Confidence_%", 50))
                sent     = row.get("Sentiment", "Neutral")
                healed   = bool(row.get("Auto_Corrected", False))
                raw_text = str(row.get(_text_col, ""))
                return _apply_prompt_to_decision(_prompt, cat, conf, sent, raw_text, healed)
            result["Decision"] = result.apply(make_decision, axis=1)

        elif t == "output":
            def make_report(row):
                parts = []
                if "Sentiment" in row:     parts.append(f"Sentiment: {row['Sentiment']} ({row.get('Sentiment_Score_%','')}%)")
                if "Category" in row:      parts.append(f"Category: {row['Category']}")
                if "Summary" in row:       parts.append(f"Summary: {row['Summary']}")
                if "Decision" in row:      parts.append(f"Decision: {row['Decision']}")
                return " | ".join(parts)
            result["Final_Report"] = result.apply(make_report, axis=1)

    return result


# ── Models ────────────────────────────────────────────────────────────────────
class AgentRequest(BaseModel):
    prompt: str
    context: str
    original_input: str
    agent_type: str = "summary"
    max_tokens: int = 400
    temperature: float = 0.4


class WorkflowRequest(BaseModel):
    nodes: list
    edges: list
    input_text: str
    max_tokens: int = 400
    temperature: float = 0.4


# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/")
def root():
    return {"message": "FlowMind AI API", "version": "3.0.0", "status": "running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/upload-file")
async def upload_file(file: UploadFile = File(...)):
    """Accept CSV / Excel / JSON, return preview + column info."""
    try:
        contents = await file.read()
        name = file.filename.lower()

        if name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contents))
        elif name.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(contents))
        elif name.endswith(".json"):
            df = pd.read_json(io.BytesIO(contents))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type. Use CSV, Excel, or JSON.")

        text_col = _detect_text_column(df)
        _store["df"]       = df
        _store["filename"] = file.filename

        preview = df.head(5).fillna("").to_dict(orient="records")
        return {
            "rows": len(df),
            "columns": list(df.columns),
            "text_column": text_col,
            "preview": preview,
            "filename": file.filename,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("upload-file error: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/run-pipeline-file")
async def run_pipeline_file(req: WorkflowRequest):
    if "df" not in _store:
        raise HTTPException(status_code=400, detail="No file uploaded. Please upload a file first.")

    # Pass full node info (typeId + prompt) in order, skip pure input nodes
    ordered_nodes = [
        {"typeId": n.get("typeId"), "prompt": n.get("prompt", "")}
        for n in req.nodes
        if n.get("typeId") != "input"
    ]

    try:
        result_df = _process_df(_store["df"], ordered_nodes)
        _store["result_df"] = result_df
        preview   = result_df.head(5).fillna("").to_dict(orient="records")
        new_cols  = [c for c in result_df.columns if c not in _store["df"].columns]
        return {
            "rows_processed": len(result_df),
            "new_columns":    new_cols,
            "preview":        preview,
            "message":        f"Processed {len(result_df)} rows. Added columns: {', '.join(new_cols)}",
        }
    except Exception as e:
        logger.error("run-pipeline-file error: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/download-result")
def download_result(fmt: str = "csv"):
    """Download the processed file as CSV or Excel."""
    if "result_df" not in _store:
        raise HTTPException(status_code=404, detail="No processed file available. Run the pipeline first.")

    df = _store["result_df"]
    base = os.path.splitext(_store.get("filename", "result"))[0]

    if fmt == "excel":
        buf = io.BytesIO()
        df.to_excel(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={base}_flowmind.xlsx"},
        )
    else:
        buf = io.StringIO()
        df.to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            io.BytesIO(buf.getvalue().encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={base}_flowmind.csv"},
        )


@app.post("/api/run-agent")
async def run_agent(req: AgentRequest):
    """Single agent on plain text (kept for backward compat)."""
    try:
        text = req.context.strip() or req.original_input.strip()
        t = req.agent_type.lower()

        if t == "sentiment":
            lbl, sc = _sentiment_on(text)
            tier = _confidence_tier(sc)
            result = json.dumps({"sentiment": lbl, "confidence": sc, "confidence_tier": tier, "emotions": [lbl.lower()], "key_phrases": []})
            conf, healed = sc, False
        elif t in ("classify", "keywords", "decision"):
            cat, conf, healed = _classify_with_healing(text)
            tier = _confidence_tier(conf)
            if t == "classify":
                result = json.dumps({"category": cat, "confidence": conf, "confidence_tier": tier, "auto_corrected": healed, "subcategory": "", "tags": [cat.lower()]})
            elif t == "keywords":
                r = _classifier(text[:512], candidate_labels=CATEGORIES)
                result = json.dumps({"keywords": r["labels"][:5], "confidence_tier": tier})
            else:
                sent_lbl, sent_conf = _sentiment_on(text)
                result = _apply_prompt_to_decision(req.prompt, cat, conf, sent_lbl, text, healed)
        elif t == "summary":
            result = _summarize(text)
            conf, healed, tier = 100, False, "HIGH"
        elif t == "preproc":
            result = _preprocess(text)
            conf, healed, tier = 100, False, "HIGH"
        else:
            result = text
            conf, healed, tier = 100, False, "HIGH"

        return {
            "result": result,
            "model": "HuggingFace (local)",
            "confidence": conf if t not in ("summary", "preproc") else None,
            "confidence_tier": tier if t not in ("summary", "preproc") else None,
            "healed": healed,
            "input_tokens": 0,
            "output_tokens": 0,
        }
    except Exception as e:
        logger.error("run-agent error: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/run-pipeline")
async def run_pipeline(req: WorkflowRequest):
    """Plain text pipeline (kept for backward compat)."""
    node_map = {n["id"]: n for n in req.nodes}
    visited, order = set(), []

    def visit(node_id):
        if node_id in visited:
            return
        visited.add(node_id)
        for edge in req.edges:
            if edge["to"] == node_id:
                visit(edge["from"])
        order.append(node_id)

    for n in req.nodes:
        visit(n["id"])

    context = req.input_text
    results = []

    for node_id in order:
        node = node_map.get(node_id)
        if not node:
            continue
        try:
            t = node.get("typeId", "summary")
            if t == "sentiment":
                lbl, sc = _sentiment_on(context)
                result = json.dumps({"sentiment": lbl, "confidence": sc})
            elif t in ("classify", "keywords", "decision"):
                cat, conf = _classify_on(context)
                if t == "decision":
                    sent_lbl, _ = _sentiment_on(context)
                    result = _apply_prompt_to_decision(node.get("prompt", ""), cat, conf, sent_lbl, req.input_text)
                else:
                    result = f"Category: {cat} ({conf}%)"
            elif t == "summary":
                result = _summarize(context)
            elif t == "preproc":
                result = _preprocess(context)
            else:
                result = context
            context = result
            results.append({"node_id": node_id, "node_type": t, "result": result, "tokens": 0})
        except Exception as e:
            results.append({"node_id": node_id, "node_type": node.get("typeId"), "error": str(e), "result": None})
            break

    return {"results": results, "total_tokens": 0, "final_output": context}


@app.get("/api/agent-types")
def get_agent_types():
    return {
        "agents": [
            {"id": "input",     "name": "Input Agent",       "badge": "IN",  "desc": "Read CSV / Excel / JSON file"},
            {"id": "preproc",   "name": "Preprocessor",      "badge": "PRE", "desc": "Clean & normalize text column"},
            {"id": "sentiment", "name": "Sentiment Analyst",  "badge": "NLP", "desc": "Add Sentiment + Score columns"},
            {"id": "summary",   "name": "Summarizer",        "badge": "SUM", "desc": "Add Summary column per row"},
            {"id": "keywords",  "name": "Keyword Extractor", "badge": "NLP", "desc": "Add Category column"},
            {"id": "decision",  "name": "Decision Agent",    "badge": "AI",  "desc": "Add Decision column per row"},
            {"id": "classify",  "name": "Classifier",        "badge": "ML",  "desc": "Add Category + Confidence columns"},
            {"id": "output",    "name": "Output Formatter",  "badge": "OUT", "desc": "Add Final_Report column + download"},
        ]
    }

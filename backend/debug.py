"""
FlowMind Error Debug Server
============================
Runs on port 8001 (separate from main app on 8000).
All errors, tracebacks, and request details are written to:
    backend/error_debug.log

Usage:
    python debug.py

Then open error_debug.log to see all errors in real time.
"""

import sys
import os
import time
import json
import traceback
import logging
from datetime import datetime
from pathlib import Path

# ── Force UTF-8 on Windows terminal ──────────────────────────────────────────
if sys.platform == "win32":
    os.environ["PYTHONIOENCODING"] = "utf-8"
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# ── Log file setup ────────────────────────────────────────────────────────────
LOG_FILE = Path(__file__).parent / "error_debug.log"

# Clear old log on each fresh start
LOG_FILE.write_text(
    f"FlowMind Error Debug Log\nStarted: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n"
    + "=" * 70 + "\n\n",
    encoding="utf-8"
)

file_handler   = logging.FileHandler(LOG_FILE, encoding="utf-8")
stream_handler = logging.StreamHandler(sys.stdout)

file_handler.setLevel(logging.DEBUG)
stream_handler.setLevel(logging.INFO)   # terminal shows INFO+
file_handler.setFormatter(logging.Formatter("%(asctime)s  %(levelname)-8s  %(message)s", datefmt="%H:%M:%S"))
stream_handler.setFormatter(logging.Formatter("%(asctime)s  %(levelname)-8s  %(message)s", datefmt="%H:%M:%S"))

root_logger = logging.getLogger()
root_logger.setLevel(logging.DEBUG)
root_logger.handlers.clear()
root_logger.addHandler(file_handler)
root_logger.addHandler(stream_handler)

logger = logging.getLogger("flowmind.debug")

def log_section(title: str):
    line = "-" * 60
    logger.info("%s", line)
    logger.info("  %s", title)
    logger.info("%s", line)

log_section(f"Session started — port 8001")
logger.info("Errors logged to: %s", LOG_FILE.resolve())

# ── Patch transformers.pipeline to log every model call ──────────────────────
import transformers
_real_pipeline = transformers.pipeline

def _logged_pipeline(task, *args, **kwargs):
    logger.info("[MODEL] Loading: task=%s  model=%s", task, kwargs.get("model", "default"))
    t0 = time.perf_counter()
    try:
        pipe = _real_pipeline(task, *args, **kwargs)
        logger.info("[MODEL] Loaded OK in %.2fs  task=%s", time.perf_counter() - t0, task)
    except Exception as e:
        logger.error("[MODEL] FAILED to load task=%s: %s", task, e)
        logger.error(traceback.format_exc())
        raise

    class _WrappedPipe:
        def __call__(self, text, **kw):
            preview = str(text)[:100].replace("\n", " ")
            logger.debug("[%s] INPUT: %s", task.upper(), preview)
            t1 = time.perf_counter()
            try:
                result = pipe(text, **kw)
                logger.debug("[%s] OUTPUT (%.2fs): %s", task.upper(), time.perf_counter() - t1, str(result)[:150])
                return result
            except Exception as e:
                logger.error("[%s] ERROR after %.2fs", task.upper(), time.perf_counter() - t1)
                logger.error("  Input  : %s", str(text)[:200])
                logger.error("  Kwargs : %s", kw)
                logger.error("  Error  : %s", e)
                logger.error("  Trace  :\n%s", traceback.format_exc())
                raise

    return _WrappedPipe()

transformers.pipeline = _logged_pipeline

# ── Import app AFTER patching ─────────────────────────────────────────────────
sys.path.insert(0, str(Path(__file__).parent))
try:
    from main import app
    logger.info("[APP] main.py imported OK")
except Exception as e:
    logger.error("[APP] FAILED to import main.py: %s", e)
    logger.error(traceback.format_exc())
    sys.exit(1)

# ── Request/Response error middleware ─────────────────────────────────────────
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

class ErrorCaptureMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        t0 = time.perf_counter()

        # Read body for logging
        body_bytes = b""
        if request.method == "POST":
            body_bytes = await request.body()
            async def _receive():
                return {"type": "http.request", "body": body_bytes}
            request._receive = _receive

        try:
            response = await call_next(request)
            elapsed = time.perf_counter() - t0

            if response.status_code >= 400:
                # Log failed requests with body
                body_preview = ""
                if body_bytes:
                    try:
                        parsed = json.loads(body_bytes)
                        # Truncate long fields
                        for k in ("context", "original_input", "input_text", "prompt"):
                            if k in parsed and len(str(parsed.get(k, ""))) > 120:
                                parsed[k] = str(parsed[k])[:120] + "..."
                        body_preview = json.dumps(parsed)
                    except Exception:
                        body_preview = body_bytes[:200].decode("utf-8", errors="replace")

                logger.error(
                    "[HTTP %d] %s %s  (%.2fs)",
                    response.status_code, request.method, request.url.path, elapsed
                )
                if body_preview:
                    logger.error("  Request body: %s", body_preview)
            else:
                logger.debug(
                    "[HTTP %d] %s %s  (%.2fs)",
                    response.status_code, request.method, request.url.path, elapsed
                )

            return response

        except Exception as e:
            elapsed = time.perf_counter() - t0
            logger.error("=" * 60)
            logger.error("[UNHANDLED] %s %s  (%.2fs)", request.method, request.url.path, elapsed)
            logger.error("  Error : %s", e)
            logger.error("  Trace :\n%s", traceback.format_exc())
            if body_bytes:
                logger.error("  Body  : %s", body_bytes[:300].decode("utf-8", errors="replace"))
            logger.error("=" * 60)
            return JSONResponse(
                status_code=500,
                content={"detail": str(e), "debug": "Check error_debug.log for full traceback"}
            )

app.add_middleware(ErrorCaptureMiddleware)

# ── Run on port 8001 ──────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    log_section("Starting server on http://localhost:8001")
    logger.info("Main app runs on  : http://localhost:8000")
    logger.info("Debug server runs : http://localhost:8001")
    logger.info("Error log file    : %s", LOG_FILE.resolve())
    logger.info("Open error_debug.log to see all errors\n")
    uvicorn.run(app, host="0.0.0.0", port=8001, log_level="warning")

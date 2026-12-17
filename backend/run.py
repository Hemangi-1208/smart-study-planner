"""Start the backend server:  python run.py

Options (environment variables): HOST (default 127.0.0.1), PORT (default 8000),
RELOAD (default 1 = restart automatically when code changes; set 0 to turn off).
"""

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
VENV_PYTHON = BACKEND_DIR / ".venv" / "bin" / "python"

# If started with a Python that isn't the project's virtual environment
# (e.g. plain `python run.py`), restart this script with the venv's Python.
if VENV_PYTHON.exists() and Path(sys.prefix).resolve() != VENV_PYTHON.parent.parent.resolve():
    os.execv(VENV_PYTHON, [str(VENV_PYTHON), __file__, *sys.argv[1:]])

import uvicorn  # noqa: E402

if __name__ == "__main__":
    os.chdir(BACKEND_DIR)  # so .env is found wherever you run this from
    uvicorn.run(
        "app.main:app",
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "8000")),
        reload=os.environ.get("RELOAD", "1") == "1",
    )

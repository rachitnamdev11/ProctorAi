"""
==============================================================
  ProctorAI — Python AI Service Configuration
  File: python-ai/config.py

  Centralizes all configurable constants that were previously
  hard-coded in detect.py. Values are read from environment
  variables (or .env file via python-dotenv if installed).

  All DEFAULTS match the original hard-coded values in detect.py
  exactly — so behavior is identical with no configuration set.

  Usage in detect.py:
    from config import config

    EAR_THRESHOLD = config.EAR_THRESHOLD
    YAW_THRESHOLD = config.YAW_THRESHOLD
    # etc.

  To customize (without touching detect.py):
    1. Copy python-ai/.env.example to python-ai/.env
    2. Edit the values in .env
    3. Restart the service

  Environment variables take priority over .env file values.
==============================================================
"""

import os
import logging

logger = logging.getLogger("proctor.config")

# ── Try to load .env file (python-dotenv is optional) ─────────
try:
    from dotenv import load_dotenv
    # Load .env from same directory as this file
    _env_path = os.path.join(os.path.dirname(__file__), ".env")
    if os.path.exists(_env_path):
        load_dotenv(_env_path)
        logger.info(f"[config] Loaded .env from: {_env_path}")
    else:
        logger.debug("[config] No .env file found — using environment variables and defaults.")
except ImportError:
    logger.debug(
        "[config] python-dotenv not installed. "
        "Using environment variables only. "
        "Install with: pip install python-dotenv"
    )


def _env(key: str, default: str) -> str:
    """Read an environment variable, falling back to default."""
    return os.environ.get(key, default)


def _env_float(key: str, default: float) -> float:
    """Read a float environment variable."""
    raw = os.environ.get(key)
    if raw is None:
        return default
    try:
        return float(raw)
    except ValueError:
        logger.warning(f"[config] Invalid float for {key}={raw!r}. Using default: {default}")
        return default


def _env_int(key: str, default: int) -> int:
    """Read an int environment variable."""
    raw = os.environ.get(key)
    if raw is None:
        return default
    try:
        return int(raw)
    except ValueError:
        logger.warning(f"[config] Invalid int for {key}={raw!r}. Using default: {default}")
        return default


def _env_bool(key: str, default: bool) -> bool:
    """Read a boolean environment variable (true/1/yes → True)."""
    raw = os.environ.get(key)
    if raw is None:
        return default
    return raw.strip().lower() in ("true", "1", "yes")


# ══════════════════════════════════════════════════════════════
#  ProctorConfig
#  All values map 1:1 to the original hard-coded constants.
# ══════════════════════════════════════════════════════════════
class ProctorConfig:
    """
    Singleton-style config class.
    Import as: from config import config
    """

    # ── File Paths ────────────────────────────────────────────
    _base_dir = os.path.dirname(os.path.abspath(__file__))

    MODEL_PATH: str = _env(
        "MODEL_PATH",
        os.path.join(_base_dir, "model", "best.pt"),
    )

    SCREENSHOTS_DIR: str = _env(
        "SCREENSHOTS_DIR",
        os.path.join(_base_dir, "screenshots"),
    )

    # ── Gaze / Head Pose Thresholds ───────────────────────────

    # EAR (Eye Aspect Ratio) — below this value = eyes closed
    # Original hard-coded value in detect.py: 0.20
    EAR_THRESHOLD: float = _env_float("EAR_THRESHOLD", 0.20)

    # Nose offset fraction → left/right gaze detected
    # Original hard-coded value in detect.py: 0.12
    YAW_THRESHOLD: float = _env_float("YAW_THRESHOLD", 0.12)

    # Pitch metric above this → looking UP
    # Original hard-coded value in detect.py: 0.62
    PITCH_UP_THR: float = _env_float("PITCH_UP_THR", 0.62)

    # Pitch metric below this → looking DOWN
    # Original hard-coded value in detect.py: 0.28
    PITCH_DOWN_THR: float = _env_float("PITCH_DOWN_THR", 0.28)

    # ── Consecutive Frame Logic ───────────────────────────────

    # How many consecutive frames of looking away → CHEATING
    # Original hard-coded value in detect.py: 2
    GAZE_CONSECUTIVE_REQUIRED: int = _env_int("GAZE_CONSECUTIVE_REQUIRED", 2)

    # ── MediaPipe FaceMesh Settings ───────────────────────────

    # Max number of faces to track (1 is correct for single-person exam)
    MAX_NUM_FACES: int = _env_int("MAX_NUM_FACES", 1)

    # Min confidence for face detection
    MIN_DETECTION_CONFIDENCE: float = _env_float("MIN_DETECTION_CONFIDENCE", 0.5)

    # Min confidence for face tracking
    MIN_TRACKING_CONFIDENCE: float = _env_float("MIN_TRACKING_CONFIDENCE", 0.5)

    # ── CORS ──────────────────────────────────────────────────

    # Allowed origins for FastAPI CORS middleware
    # Use "*" for development; set to specific domains in production
    CORS_ORIGINS: str = _env("CORS_ORIGINS", "*")

    # ── Server ────────────────────────────────────────────────

    HOST: str = _env("HOST", "0.0.0.0")
    PORT: int = _env_int("PORT", 8000)

    # ── Logging ───────────────────────────────────────────────

    # "DEBUG" | "INFO" | "WARNING" | "ERROR"
    LOG_LEVEL: str = _env("LOG_LEVEL", "INFO")

    # ── Screenshot ────────────────────────────────────────────

    # Whether to save screenshots on violations (disable to reduce disk usage)
    SAVE_SCREENSHOTS: bool = _env_bool("SAVE_SCREENSHOTS", True)

    def __repr__(self):
        return (
            f"ProctorConfig("
            f"MODEL_PATH={self.MODEL_PATH!r}, "
            f"EAR_THRESHOLD={self.EAR_THRESHOLD}, "
            f"YAW_THRESHOLD={self.YAW_THRESHOLD}, "
            f"PITCH_UP_THR={self.PITCH_UP_THR}, "
            f"PITCH_DOWN_THR={self.PITCH_DOWN_THR}, "
            f"GAZE_CONSECUTIVE_REQUIRED={self.GAZE_CONSECUTIVE_REQUIRED}"
            f")"
        )


# ── Module-level singleton instance ───────────────────────────
config = ProctorConfig()

# ── Startup log ───────────────────────────────────────────────
logging.basicConfig(level=getattr(logging, config.LOG_LEVEL.upper(), logging.INFO))
logger.info(f"[config] Active configuration: {config}")
logger.info(f"[config] Screenshots directory: {config.SCREENSHOTS_DIR}")
logger.info(f"[config] Model path:            {config.MODEL_PATH}")

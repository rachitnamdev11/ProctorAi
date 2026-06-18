# =============================================================
# detect.py — Cheating Detection Logic
# =============================================================
#
# MODEL CLASSES (YOLO):
#   0: "face"   — person's face
#   1: "eye"    — eyes (noted only)
#   2: "phone"  — mobile device
#
# HEAD POSE is computed HERE in Python using MediaPipe FaceMesh.
# No JavaScript gaze detection is needed.
#
# DETECTION RULES (priority order):
#   1. Phone detected          → CHEATING  (immediate)
#   2. face_count >= 2         → CHEATING  (immediate)
#   3. face_count == 0         → SUSPICIOUS
#   4. head_direction == left/right/up → CHEATING after 2 consecutive cycles
#   5. head_direction == down  → SAFE
#   6. eyes_closed             → SAFE
#   7. head_direction straight → SAFE
#
# OUTPUT FORMAT (every cycle):
#   {
#     "face_count":      int,
#     "phone_detected":  bool,
#     "head_direction":  "straight" | "left" | "right" | "up" | "down",
#     "eyes_closed":     bool,
#     "status":          "SAFE" | "SUSPICIOUS" | "CHEATING",
#     "message":         str,
#     "objects":         list,
#     "cheating":        bool   ← backward compat
#   }
# =============================================================

import os
import base64
import datetime
import logging
import math

import cv2
import numpy as np
import mediapipe as mp

# ── PyTorch 2.6+ Fix ───────────────────────────────────────
import torch
_orig_load = torch.load
def _patched_load(f, *args, **kwargs):
    kwargs.setdefault("weights_only", False)
    return _orig_load(f, *args, **kwargs)
torch.load = _patched_load

from ultralytics import YOLO

logger = logging.getLogger("detect")

# ── Paths ──────────────────────────────────────────────────
BASE_DIR        = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH      = os.path.join(BASE_DIR, "model", "best.pt")
SCREENSHOTS_DIR = os.path.join(BASE_DIR, "screenshots")
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

# ── Load YOLO Model ────────────────────────────────────────
logger.info(f"Loading YOLO model from: {MODEL_PATH}")
if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(f"Model not found: {MODEL_PATH}")

yolo_model = YOLO(MODEL_PATH)
logger.info(f" YOLO loaded. Classes: {yolo_model.names}")

# ── Load MediaPipe FaceMesh (once, at module level) ────────
# static_image_mode=True: each frame is processed independently
# (correct for API calls every 3 seconds, no inter-frame tracking needed)
_mp_face_mesh = mp.solutions.face_mesh.FaceMesh(
    static_image_mode=True,
    max_num_faces=1,
    refine_landmarks=True,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5,
)
logger.info(" MediaPipe FaceMesh loaded")

# ── MediaPipe landmark indices ─────────────────────────────
_NOSE_TIP   = 1
_CHIN       = 152
_FOREHEAD   = 10
_EYE_R_OUT  = 33    # person's right eye outer corner
_EYE_L_OUT  = 263   # person's left  eye outer corner

# EAR (Eye Aspect Ratio) — 6 points per eye
# [outer, upper-outer, upper-inner, inner, lower-inner, lower-outer]
_EAR_LEFT  = [362, 385, 387, 263, 373, 380]
_EAR_RIGHT = [33,  160, 158, 133, 153, 144]

EAR_THRESHOLD      = 0.20   # below this → eyes closed
YAW_THRESHOLD      = 0.12   # nose offset fraction → left/right detected
PITCH_UP_THR       = 0.62   # pitch metric > this  → looking UP
PITCH_DOWN_THR     = 0.28   # pitch metric < this  → looking DOWN

# ── Consecutive gaze tracking ──────────────────────────────
GAZE_CONSECUTIVE_REQUIRED = 2   # need 2 cycles in a row → CHEATING

# session_id → {"gaze_streak": int}
session_state: dict = {}


# ── Helper: Decode Base64 → OpenCV BGR Frame ───────────────
def decode_base64_to_frame(b64: str) -> np.ndarray:
    if "," in b64:
        b64 = b64.split(",", 1)[1]
    arr   = np.frombuffer(base64.b64decode(b64), dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Cannot decode image bytes")
    return frame


# ── Helper: Save Screenshot ────────────────────────────────
def save_screenshot(frame: np.ndarray, reason: str):
    ts   = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    name = f"screenshot_{ts}_{reason}.jpg"
    cv2.imwrite(os.path.join(SCREENSHOTS_DIR, name), frame)
    logger.info(f" {name}")


# ── Helper: Eye Aspect Ratio ───────────────────────────────
def _ear(lm, indices: list) -> float:
    """EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|)"""
    pts = [lm[i] for i in indices]
    def d(a, b):
        return math.sqrt((a.x - b.x)**2 + (a.y - b.y)**2)
    p1, p2, p3, p4, p5, p6 = pts
    vert = d(p2, p6) + d(p3, p5)
    horiz = 2.0 * d(p1, p4)
    return vert / horiz if horiz > 1e-6 else 0.30


# ── Head Pose + Eye State from MediaPipe ──────────────────
def compute_gaze(frame_bgr: np.ndarray) -> tuple:
    """
    Runs MediaPipe FaceMesh on one BGR frame.

    Returns:
        (head_direction: str, eyes_closed: bool)

        head_direction: "straight" | "left" | "right" | "up" | "down"
        eyes_closed:    True when both eyes are shut (EAR < threshold)

    Head direction logic (landmark ratio method — no PnP needed):

        YAW  (left/right):
          yaw_metric = (nose.x − face_center_x) / face_width
          In non-mirrored camera image (what canvas.toDataURL gives us):
            yaw_metric < −YAW_THR → person looking to their RIGHT
            yaw_metric >  YAW_THR → person looking to their LEFT
          Both LEFT and RIGHT are treated as "looking away" for cheating.

        PITCH (up/down):
          pitch_metric = (chin.y − nose.y) / (chin.y − forehead.y)
          Neutral ≈ 0.45
          > PITCH_UP_THR  → looking UP   (chin drops, nose rises)
          < PITCH_DOWN_THR → looking DOWN (chin rises, nose drops)
    """
    # Convert BGR → RGB for MediaPipe
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    results = _mp_face_mesh.process(rgb)

    if not results.multi_face_landmarks:
        return "straight", False   # no face visible; YOLO handles face_count=0

    lm = results.multi_face_landmarks[0].landmark

    # ── Eye closure (EAR) ──────────────────────────────────
    ear_l = _ear(lm, _EAR_LEFT)
    ear_r = _ear(lm, _EAR_RIGHT)
    eyes_closed = (ear_l + ear_r) / 2 < EAR_THRESHOLD
    if eyes_closed:
        return "straight", True   # SAFE — eyes closed

    nose     = lm[_NOSE_TIP]
    chin     = lm[_CHIN]
    forehead = lm[_FOREHEAD]
    eye_r    = lm[_EYE_R_OUT]
    eye_l    = lm[_EYE_L_OUT]

    # ── YAW metric ─────────────────────────────────────────
    face_cx  = (eye_r.x + eye_l.x) / 2.0
    face_w   = abs(eye_l.x - eye_r.x)
    yaw_m    = (nose.x - face_cx) / face_w if face_w > 1e-6 else 0.0

    # ── PITCH metric ───────────────────────────────────────
    chin_fh  = chin.y - forehead.y
    pitch_m  = (chin.y - nose.y) / chin_fh if abs(chin_fh) > 1e-6 else 0.45

    logger.debug(
        f"MediaPipe | yaw={yaw_m:.3f} pitch={pitch_m:.3f} "
        f"EAR={ear_l:.3f}/{ear_r:.3f}"
    )

    # ── Classify direction ──────────────────────────────────
    if yaw_m < -YAW_THRESHOLD:       return "right",    False
    if yaw_m >  YAW_THRESHOLD:       return "left",     False
    if pitch_m > PITCH_UP_THR:       return "up",       False
    if pitch_m < PITCH_DOWN_THR:     return "down",     False
    return "straight", False


# ── Helper: Build standard result dict ────────────────────
def _result(face_count, phone_detected, head_direction,
            eyes_closed, status, message, objects) -> dict:
    return {
        "face_count":     face_count,
        "phone_detected": phone_detected,
        "head_direction": head_direction,
        "eyes_closed":    eyes_closed,
        "status":         status,
        "message":        message,
        "objects":        objects,
        "cheating":       status == "CHEATING",
    }


# ── Main Detection Function ────────────────────────────────
def run_detection(
    base64_image: str,
    session_id:   str = "default",
    gaze_direction: str = "straight",   # ignored — kept for API compat
) -> dict:
    """
    Analyzes one webcam frame.

    Steps:
      1. Decode base64 → BGR frame
      2. YOLO → face_count, phone_count, objects list
      3. MediaPipe FaceMesh → head_direction, eyes_closed
      4. Apply business rules in priority order
    """

    # ── 1. Decode ───────────────────────────────────────────
    try:
        frame = decode_base64_to_frame(base64_image)
    except Exception as e:
        logger.error(f"Decode error: {e}")
        return _result(0, False, "straight", False, "SAFE",
                       f"Decode error: {e}", [])

    # ── 2. YOLO inference ───────────────────────────────────
    yolo_results = yolo_model(frame, verbose=False)
    objects      = []
    face_count   = 0
    phone_count  = 0

    for box in yolo_results[0].boxes:
        label      = yolo_model.names[int(box.cls[0])].lower()
        confidence = float(box.conf[0])
        coords     = [round(c, 1) for c in box.xyxy[0].tolist()]
        objects.append({"label": label, "confidence": round(confidence, 2), "box": coords})
        if label == "face":
            face_count += 1
        elif label == "phone":
            phone_count += 1

    # ── 3. MediaPipe head pose ──────────────────────────────
    head_direction, eyes_closed = compute_gaze(frame)

    logger.info(
        f"[{session_id}] YOLO: faces={face_count} phones={phone_count} "
        f"| MediaPipe: dir={head_direction} eyes_closed={eyes_closed}"
    )

    # ── 4. Session state ────────────────────────────────────
    if session_id not in session_state:
        session_state[session_id] = {"gaze_streak": 0}
    state = session_state[session_id]

    # ══════════════════════════════════════════════════════
    #  PRIORITY 1: Phone → CHEATING (immediate, single frame)
    # ══════════════════════════════════════════════════════
    if phone_count > 0:
        save_screenshot(frame, "phone_detected")
        state["gaze_streak"] = 0
        return _result(face_count, True, head_direction, eyes_closed,
                       "CHEATING", " Mobile Phone Detected", objects)

    # ══════════════════════════════════════════════════════
    #  PRIORITY 2: Multiple faces → CHEATING (immediate)
    # ══════════════════════════════════════════════════════
    if face_count >= 2:
        save_screenshot(frame, "multiple_persons")
        state["gaze_streak"] = 0
        return _result(face_count, False, head_direction, eyes_closed,
                       "CHEATING",
                       f" Multiple Faces Detected ({face_count} faces)",
                       objects)

    # ══════════════════════════════════════════════════════
    #  PRIORITY 3: No face → SUSPICIOUS (not CHEATING)
    # ══════════════════════════════════════════════════════
    if face_count == 0:
        state["gaze_streak"] = 0
        return _result(0, False, head_direction, eyes_closed,
                       "SUSPICIOUS", " Face Not Visible", objects)

    # ══════════════════════════════════════════════════════
    #  PRIORITY 4: Gaze rules (exactly 1 face, no phone)
    # ══════════════════════════════════════════════════════

    # 4a. Eyes closed → SAFE (never penalise blinking/resting)
    if eyes_closed:
        state["gaze_streak"] = 0
        return _result(face_count, False, "straight", True,
                       "SAFE", " Eyes Closed — Not Cheating", objects)

    # 4b. Looking DOWN → SAFE (reading, thinking)
    if head_direction == "down":
        state["gaze_streak"] = 0
        return _result(face_count, False, head_direction, False,
                       "SAFE", " Looking Down — Not Cheating", objects)

    # 4c. Looking LEFT / RIGHT / UP → consecutive check
    if head_direction in ("left", "right", "up"):
        state["gaze_streak"] += 1
        logger.info(
            f"[{session_id}] Gaze-away streak: "
            f"{state['gaze_streak']}/{GAZE_CONSECUTIVE_REQUIRED}"
        )
        if state["gaze_streak"] >= GAZE_CONSECUTIVE_REQUIRED:
            save_screenshot(frame, f"looking_{head_direction}")
            return _result(
                face_count, False, head_direction, False,
                "CHEATING",
                f" Looking {head_direction.capitalize()} — Eyes on Screen!",
                objects,
            )
        else:
            return _result(
                face_count, False, head_direction, False,
                "SUSPICIOUS",
                f" Looking {head_direction.capitalize()} — Warning "
                f"({state['gaze_streak']}/{GAZE_CONSECUTIVE_REQUIRED})",
                objects,
            )

    # 4d. Straight → SAFE
    state["gaze_streak"] = 0
    return _result(face_count, False, head_direction, False,
                   "SAFE", " All Clear — Exam Proceeding Normally", objects)

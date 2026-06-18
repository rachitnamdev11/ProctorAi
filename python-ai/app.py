"""
==============================================================
  Python AI Service - Cheating Detection using YOLOv8
  File: python-ai/app.py
  Description: FastAPI service that loads a YOLOv8 model and
               performs real-time cheating detection on images.
==============================================================
"""

import os
import base64
import io
import logging

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image

# ── PyTorch 2.6+ fix ───────────────────────────────────────
# PyTorch 2.6 changed torch.load() to default to weights_only=True.
# This breaks ultralytics .pt files which contain custom Python classes.
# We patch torch.load BEFORE importing ultralytics so it always uses
# weights_only=False. This is safe because it's YOUR OWN trained model.
import torch
_original_torch_load = torch.load
def _patched_torch_load(f, *args, **kwargs):
    kwargs.setdefault("weights_only", False)  # Allow full pickle loading
    return _original_torch_load(f, *args, **kwargs)
torch.load = _patched_torch_load

from ultralytics import YOLO

# ── Logging setup ──────────────────────────────────────────
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("proctor-ai")
logger.info("✅ torch.load patched for weights_only=False (PyTorch 2.6+ fix)")

# ── App init ───────────────────────────────────────────────
app = FastAPI(
    title="ProctorAI - Cheating Detection Service",
    description="YOLOv8-powered API that detects cheating in online exams.",
    version="1.0.0",
)

# ── CORS: allow all origins so Node.js backend can call this ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Model path (relative to this file) ────────────────────
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model", "best.pt")

# ── Load model at startup (once, not per request) ─────────
logger.info(f"Loading YOLOv8 model from: {MODEL_PATH}")

if not os.path.exists(MODEL_PATH):
    raise RuntimeError(
        f"Model not found at {MODEL_PATH}. "
        "Please place your 'best.pt' file inside python-ai/model/"
    )

model = YOLO(MODEL_PATH)
logger.info("✅ YOLOv8 model loaded successfully!")

# ── Labels that match your custom best.pt model ───────────
# Run: python3 -c "from ultralytics import YOLO; m=YOLO('model/best.pt'); print(m.names)"
# to see all class names your model was trained on.
#
# Your model classes: {0: 'face', 1: 'eye', 2: 'phone'}
#
# FACE_LABELS: any of these = a person is present
FACE_LABELS  = {"face", "person"}      # 'person' kept as fallback for other models

# PHONE_LABELS: any of these = mobile device cheating
PHONE_LABELS = {"phone", "cell phone", "mobile phone"}


# ── Request schema ─────────────────────────────────────────
class DetectionRequest(BaseModel):
    """
    Expects a JSON body with:
      - image: base64-encoded JPEG/PNG string (without the data URI prefix)
    """
    image: str  # base64 encoded image string


# ── Response schema ────────────────────────────────────────
class DetectionBox(BaseModel):
    label: str
    confidence: float
    box: list  # [x1, y1, x2, y2]


class DetectionResponse(BaseModel):
    cheating: bool
    detections: list  # full detail list used internally
    objects: list     # simple label list used by the frontend
    message: str


# ── Helper: decode base64 image to PIL Image ───────────────
def decode_base64_image(base64_str: str) -> Image.Image:
    """
    Decodes a base64-encoded image string into a PIL Image.
    Strips the 'data:image/...;base64,' prefix if present.
    """
    # Remove data URI prefix if present (e.g. "data:image/jpeg;base64,")
    if "," in base64_str:
        base64_str = base64_str.split(",", 1)[1]

    image_bytes = base64.b64decode(base64_str)
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return image


# ── Detection logic ────────────────────────────────────────
def analyze_detections(results) -> DetectionResponse:
    """
    Analyzes YOLOv8 results and applies cheating rules.

    Your model classes: face=0, eye=1, phone=2

    Rules:
      1. No 'face' detected       → cheating (student not in frame)
      2. More than 1 'face'       → cheating (multiple people)
      3. 'phone' detected         → cheating (device usage)
      4. Otherwise                → safe
    """
    detections = []
    face_count    = 0   # counts 'face' detections
    phone_detected = False

    # Iterate over all detected bounding boxes
    for box in results[0].boxes:
        label      = model.names[int(box.cls[0])].lower()
        confidence = float(box.conf[0])
        coords     = box.xyxy[0].tolist()  # [x1, y1, x2, y2]

        detections.append({
            "label":      label,
            "confidence": round(confidence, 2),
            "box":        [round(c, 1) for c in coords],
        })

        # Count how many faces (= persons) are visible
        if label in FACE_LABELS:
            face_count += 1

        # Check for phone/mobile device
        if label in PHONE_LABELS:
            phone_detected = True

    # Simple label list for the frontend DetectionStatus component
    object_labels = [d["label"] for d in detections]

    # ── Apply cheating rules ──────────────────────────────
    if face_count == 0:
        return DetectionResponse(
            cheating=True,
            detections=detections,
            objects=object_labels,
            message="⚠️ No face detected. Please face the camera.",
        )

    if face_count > 1:
        return DetectionResponse(
            cheating=True,
            detections=detections,
            objects=object_labels,
            message=f"🚨 Multiple people detected ({face_count} faces in frame).",
        )

    if phone_detected:
        return DetectionResponse(
            cheating=True,
            detections=detections,
            objects=object_labels,
            message="📱 Mobile phone usage detected. Please put your phone away.",
        )

    # All checks passed — safe
    return DetectionResponse(
        cheating=False,
        detections=detections,
        objects=object_labels,
        message="✅ No anomalies detected. Exam is proceeding normally.",
    )


# ── Routes ─────────────────────────────────────────────────

@app.get("/")
def root():
    """Health check endpoint."""
    return {"status": "running", "service": "ProctorAI Detection Service"}


@app.get("/health")
def health():
    """Health check for monitoring."""
    return {"status": "ok", "model_loaded": True}


@app.post("/detect", response_model=DetectionResponse)
async def detect_cheating(request: DetectionRequest):
    """
    Main detection endpoint.
    
    Receives a base64-encoded image, runs YOLOv8 inference,
    and returns whether cheating is detected along with details.
    
    Request body:
      { "image": "<base64_string>" }
    
    Response:
      {
        "cheating": true/false,
        "detections": [...],
        "message": "..."
      }
    """
    try:
        # Step 1: Decode the base64 image
        image = decode_base64_image(request.image)
        logger.info(f"Image received: {image.size[0]}x{image.size[1]} px")

        # Step 2: Convert PIL Image → NumPy array for YOLO
        image_np = np.array(image)

        # Step 3: Run YOLOv8 inference
        results = model(image_np, verbose=False)

        # Step 4: Analyze results and apply cheating rules
        response = analyze_detections(results)

        logger.info(
            f"Detection complete | cheating={response.cheating} | "
            f"objects={[d['label'] for d in response.detections]}"
        )
        return response

    except Exception as e:
        logger.error(f"Detection error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Detection failed: {str(e)}")


# ── Run directly with: python app.py ──────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)

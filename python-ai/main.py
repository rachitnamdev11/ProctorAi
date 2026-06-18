# =============================================================
# main.py - FastAPI Application Entry Point
# =============================================================
# This is the main file that starts the FastAPI web server.
#
# What this file does:
#   1. Creates the FastAPI app
#   2. Adds CORS middleware (so Node.js backend can call this)
#   3. Defines the request/response data models
#   4. Registers the /detect route
#   5. Calls detect.py to run the actual AI detection
#
# What this file does NOT do:
#   - Any detection logic (that's in detect.py)
#   - Any image processing (that's in detect.py)
#
# Run with:
#   venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
#
# Then test at: http://localhost:8000/docs (auto-generated API docs)
# =============================================================

# ── Imports ────────────────────────────────────────────────
# pyrefly: ignore [missing-import]
from fastapi import FastAPI, HTTPException
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from pydantic import BaseModel

# Import our detection function from detect.py
# When this line runs, detect.py is loaded and the YOLO model is initialized
from detect import run_detection


# ── Create FastAPI App ─────────────────────────────────────
# FastAPI automatically generates interactive docs at /docs
app = FastAPI(
    title="ProctorAI – Cheating Detection Service",
    description=(
        "YOLOv8-powered cheating detection API. "
        "Send a base64 webcam frame and get back whether cheating is detected."
    ),
    version="1.0.0",
)


# ── CORS Middleware ────────────────────────────────────────
# CORS = Cross-Origin Resource Sharing
# Without this, the Node.js backend (on port 5001) would be
# blocked from calling this API (on port 8000) by browser security rules.
#
# allow_origins=["*"] means any domain can call this API.
# In production you would restrict this to your specific domain.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],       # Allow GET, POST, etc.
    allow_headers=["*"],       # Allow all headers
)


# ── Request Model ──────────────────────────────────────────
# Pydantic BaseModel defines the shape of the incoming JSON body.
# FastAPI uses this to:
#   1. Automatically validate the request body
#   2. Show the schema in the /docs page
#   3. Give us type hints in our code
class DetectionRequest(BaseModel):
    """
    The JSON body that Node.js sends to POST /detect.

    Example:
        {
            "image": "/9j/4AAQSkZJRg...",   (base64 JPEG string)
            "sessionId": "session-123",      (optional)
            "gazeDirection": "looking_away"  (from MediaPipe FaceMesh)
        }
    """
    # The base64-encoded webcam frame (required)
    image: str

    # Optional session identifier for tracking
    sessionId: str = "unknown"

    # gazeDirection is no longer used — head pose is computed inside detect.py
    # by Python MediaPipe FaceMesh. Kept here only for backward compatibility
    # with older frontend versions that still send it.
    gazeDirection: str = "straight"  # ignored


# ── Response Model ─────────────────────────────────────────
# Defines the shape of the JSON we send back to Node.js.
class DetectedObject(BaseModel):
    """
    A single object detected in the frame.

    Example:
        { "label": "cell phone", "confidence": 0.92, "box": [10, 20, 100, 150] }
    """
    label:      str    # Object name, e.g. "person", "cell phone"
    confidence: float  # How confident the model is (0.0 to 1.0)
    box:        list   # Bounding box [x1, y1, x2, y2]


class DetectionResponse(BaseModel):
    """
    The full response sent back to Node.js after detection.

    Required output format:
        {
            "face_count":     1,
            "phone_detected": false,
            "head_direction": "straight",
            "eyes_closed":    false,
            "status":         "SAFE",
            "message":        "All clear",
            "objects":        [...],
            "cheating":       false    ← backward-compat alias for status==CHEATING
        }
    """
    face_count:     int    # 0, 1, or 2+
    phone_detected: bool   # True if a phone was detected
    head_direction: str    # straight | left | right | up | down
    eyes_closed:    bool   # True when eyes are shut
    status:         str    # SAFE | SUSPICIOUS | CHEATING
    message:        str    # Human-readable description
    objects:        list   # Raw YOLO detections
    cheating:       bool   # True iff status == CHEATING (backward compat)


# ── Routes ─────────────────────────────────────────────────

@app.get("/")
def root():
    """
    Health check endpoint.
    Open http://localhost:8000 in a browser to confirm the server is running.
    """
    return {
        "status":  "running",
        "service": "ProctorAI Cheating Detection",
        "docs":    "http://localhost:8000/docs",
    }


@app.get("/health")
def health():
    """
    Health check for automated monitoring.
    Returns: { "status": "ok" }
    """
    return {"status": "ok", "model_loaded": True}


@app.post("/detect", response_model=DetectionResponse)
async def detect(request: DetectionRequest):
    """
    Main detection endpoint.

    Receives a base64 webcam frame from the Node.js backend,
    runs YOLOv8 inference, applies cheating rules,
    and returns the result.

    Request body:
        { "image": "<base64 string>", "sessionId": "abc" }

    Response:
        {
            "cheating": true/false,
            "objects":  [ { "label": "...", "confidence": 0.9, "box": [...] } ],
            "message":  "..."
        }
    """

    # Make sure an image was actually provided
    if not request.image:
        raise HTTPException(
            status_code=400,
            detail="Missing 'image' field. Send a base64-encoded image string."
        )

    print(f"\n[main.py]  Detection request | Session: {request.sessionId}")

    try:
        # Call run_detection with the image, session ID, and gaze direction.
        # gazeDirection is computed client-side by MediaPipe FaceMesh and
        # forwarded through the Node.js backend to here.
        result = run_detection(
            request.image,
            session_id=request.sessionId,
            gaze_direction=request.gazeDirection,
        )

        print(
            f"[main.py]  Result → status={result['status']} "
            f"faces={result['face_count']} phone={result['phone_detected']} "
            f"dir={result['head_direction']} eyes_closed={result['eyes_closed']}"
        )

        # Return the result as a JSON response
        # FastAPI will validate it against DetectionResponse before sending
        return result

    except Exception as e:
        # Catch any unexpected errors so the server doesn't crash
        print(f"[main.py]  Unexpected error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Detection failed: {str(e)}"
        )


# ── Run Directly (optional) ────────────────────────────────
# This block only runs if you do: python main.py
# Normally you use uvicorn to run the server:
#   venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
if __name__ == "__main__":
    # pyrefly: ignore [missing-import]
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
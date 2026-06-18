#!/bin/bash
# ==============================================================
#  start.sh - Convenience script to start all services
#  Usage: chmod +x start.sh && ./start.sh
# ==============================================================

echo ""
echo "╔══════════════════════════════════════╗"
echo "║       ProctorAI - Starting Up        ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Get the directory where this script lives
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ── Start Python AI Service ─────────────────────────────────
echo " Starting Python AI Service (Port 8000)..."
osascript -e "tell application \"Terminal\" to do script \"cd '$SCRIPT_DIR/python-ai' && venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload\""

sleep 2

# ── Start Node.js Backend ───────────────────────────────────
echo " Starting Node.js Backend (Port 5001)..."
osascript -e "tell application \"Terminal\" to do script \"cd '$SCRIPT_DIR/node-backend' && npm start\""

sleep 2

# ── Start React Frontend ────────────────────────────────────
echo "  Starting React Frontend (Port 5173)..."
osascript -e "tell application \"Terminal\" to do script \"cd '$SCRIPT_DIR/frontend' && npm run dev\""

sleep 3

# ── Open browser ────────────────────────────────────────────
echo " Opening browser at http://localhost:5173 ..."
open "http://localhost:5173"

echo ""
echo " All services started!"
echo "   Frontend:     http://localhost:5173"
echo "   Node Backend: http://localhost:5001"
echo "   Python AI:    http://localhost:8000"
echo ""
echo " Screenshots saved to: $SCRIPT_DIR/screenshots/"
echo ""

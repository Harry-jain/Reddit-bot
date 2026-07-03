#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/server"
python3 -m venv .venv
./.venv/bin/pip install --upgrade pip -q
./.venv/bin/pip install -r requirements.txt -q

echo ""
echo "Done. Verify it worked:"
echo "  server/.venv/bin/python -c \"import mcp, requests, vaderSentiment, sklearn; print('OK')\""
echo ""
echo "Now run the frontend:"
echo "  cd web && npm install && npm run dev"

import pytest
from fastapi.testclient import TestClient
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from main import app

client = TestClient(app)

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

def test_register_no_face_returns_400():
    import base64
    from PIL import Image
    import io
    img = Image.new("RGB", (10, 10), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()

    res = client.post("/face/register", json={"employeeId": "EMP001", "imageBase64": b64})
    assert res.status_code == 400
    assert "No face detected" in res.json()["detail"]

def test_verify_no_face_returns_400():
    import base64
    from PIL import Image
    import io
    img = Image.new("RGB", (10, 10), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode()

    res = client.post("/face/verify", json={"imageBase64": b64, "storedEncoding": "dummyencoding=="})
    assert res.status_code == 400

import base64
import binascii
import io
import numpy as np
from PIL import Image
import cv2
from typing import Optional

def decode_base64_image(image_base64: str) -> np.ndarray:
    if not image_base64:
        raise ValueError("Image payload is empty")

    payload = image_base64.strip()
    if payload.startswith("data:") and "," in payload:
        payload = payload.split(",", 1)[1]

    try:
        image_data = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Invalid base64 image payload") from exc

    try:
        image = Image.open(io.BytesIO(image_data)).convert("RGB")
    except Exception as exc:
        raise ValueError("Invalid image payload") from exc

    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

def detect_and_encode_face(image: np.ndarray) -> Optional[str]:
    face_cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))

    if len(faces) == 0:
        return None

    x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
    face_roi = cv2.resize(gray[y:y+h, x:x+w], (128, 128))

    encoding = face_roi.flatten().astype(np.float32)
    encoding = encoding / np.linalg.norm(encoding)

    encoding_bytes = encoding.tobytes()
    return base64.b64encode(encoding_bytes).decode("utf-8")

def encoding_from_string(encoding_str: str) -> np.ndarray:
    encoding_bytes = base64.b64decode(encoding_str)
    return np.frombuffer(encoding_bytes, dtype=np.float32)

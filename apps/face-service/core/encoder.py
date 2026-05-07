import base64
import binascii
import io
import numpy as np
from PIL import Image
import face_recognition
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

    return np.array(image)


def detect_and_encode_face(image: np.ndarray) -> Optional[str]:
    # face_recognition expects RGB (already the case from decode_base64_image)
    encodings = face_recognition.face_encodings(image)
    if not encodings:
        return None
    # Use the largest/first detected face
    encoding = encodings[0]  # 128-dimensional float64 vector
    return base64.b64encode(encoding.tobytes()).decode("utf-8")


def encoding_from_string(encoding_str: str) -> np.ndarray:
    encoding_bytes = base64.b64decode(encoding_str)
    return np.frombuffer(encoding_bytes, dtype=np.float64)

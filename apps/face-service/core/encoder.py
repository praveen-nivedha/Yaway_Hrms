import base64
import binascii
import io
import os
import numpy as np
from PIL import Image
from insightface.app import FaceAnalysis
from typing import Optional

_face_app: Optional[FaceAnalysis] = None

def _get_app() -> FaceAnalysis:
    global _face_app
    if _face_app is None:
        # Docker sets INSIGHTFACE_MODEL_ROOT=/models (baked into image)
        # Native dev falls back to ~/.insightface (auto-downloaded on first run)
        model_root = os.environ.get(
            'INSIGHTFACE_MODEL_ROOT',
            os.path.join(os.path.expanduser('~'), '.insightface'),
        )
        _face_app = FaceAnalysis(
            name='buffalo_l',
            root=model_root,
            providers=['CPUExecutionProvider'],
        )
        _face_app.prepare(ctx_id=0, det_size=(640, 640))
    return _face_app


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


def detect_and_encode_face(image_rgb: np.ndarray) -> Optional[str]:
    app = _get_app()
    # InsightFace expects BGR
    image_bgr = image_rgb[:, :, ::-1]
    faces = app.get(image_bgr)
    if not faces:
        return None
    # Pick the largest detected face
    face = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
    # embedding is 512-d float32 (ArcFace)
    return base64.b64encode(face.embedding.astype(np.float32).tobytes()).decode("utf-8")


def encoding_from_string(encoding_str: str) -> np.ndarray:
    encoding_bytes = base64.b64decode(encoding_str)
    return np.frombuffer(encoding_bytes, dtype=np.float32)

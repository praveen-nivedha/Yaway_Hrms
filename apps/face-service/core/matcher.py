import numpy as np
from typing import Tuple

# ArcFace embeddings are L2-normalised, so cosine similarity is the correct
# distance metric. Threshold 0.4 is standard for buffalo_l (higher = stricter).
THRESHOLD = 0.4


def compare_faces(stored: np.ndarray, live: np.ndarray) -> Tuple[bool, float]:
    stored_norm = stored / (np.linalg.norm(stored) + 1e-10)
    live_norm = live / (np.linalg.norm(live) + 1e-10)
    similarity = float(np.dot(stored_norm, live_norm))
    matched = similarity > THRESHOLD
    # Scale confidence to 0–1 range above threshold
    confidence = max(0.0, min(1.0, (similarity - THRESHOLD) / (1.0 - THRESHOLD)))
    return matched, round(confidence, 4)

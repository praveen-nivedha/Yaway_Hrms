import numpy as np
from typing import Tuple


def compare_faces(stored_encoding: np.ndarray, live_encoding: np.ndarray) -> Tuple[bool, float]:
    # L2 distance on 128-d dlib embeddings — standard threshold is 0.6
    distance = float(np.linalg.norm(stored_encoding - live_encoding))
    threshold = 0.6
    matched = distance < threshold
    confidence = max(0.0, 1.0 - (distance / threshold))
    return matched, round(confidence, 4)

import numpy as np
from typing import Tuple

def compare_faces(stored_encoding: np.ndarray, live_encoding: np.ndarray) -> Tuple[bool, float]:
    distance = float(np.linalg.norm(stored_encoding - live_encoding))
    threshold = 0.4
    matched = distance < threshold
    confidence = max(0.0, 1.0 - (distance / threshold))
    return matched, round(confidence, 4)

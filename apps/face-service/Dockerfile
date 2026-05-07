# Stage 1 — build packages (has g++ for insightface C extension)
FROM python:3.11-slim AS builder

RUN apt-get update && apt-get install -y \
    build-essential libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# Pre-download the buffalo_l model pack during build so the container
# starts instantly and needs no outbound network at runtime
RUN PYTHONPATH=/install/lib/python3.11/site-packages \
    python -c "\
from insightface.app import FaceAnalysis; \
app = FaceAnalysis(name='buffalo_l', root='/models', providers=['CPUExecutionProvider']); \
app.prepare(ctx_id=0, det_size=(640, 640))"

# Stage 2 — lean runtime (no build tools)
FROM python:3.11-slim AS runtime

# libglib2.0-0 for opencv, libgl1 for opencv GUI internals loaded at import time
RUN apt-get update && apt-get install -y \
    libglib2.0-0 libgl1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV INSIGHTFACE_MODEL_ROOT=/models

COPY --from=builder /install /usr/local
COPY --from=builder /models /models

COPY . .

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

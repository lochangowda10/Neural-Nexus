FROM python:3.12-slim

WORKDIR /app

# System libs required by OpenCV & PyMuPDF
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/pyproject.toml /app/backend/
COPY backend/ /app/backend/
COPY shared/ /app/shared/

WORKDIR /app/backend
RUN pip install --no-cache-dir . \
    && python -c "from rapidocr_onnxruntime import RapidOCR; RapidOCR()"

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

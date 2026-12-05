FROM ghcr.io/astral-sh/uv:0.9.18 AS uv
FROM python:3.11-slim
COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /srv/backend
ENV UV_LINK_MODE=copy PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/app ./app
COPY backend/assets ./assets
RUN useradd --create-home verifier
USER verifier
CMD [".venv/bin/python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--no-access-log"]

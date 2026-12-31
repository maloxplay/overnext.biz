FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends git openssh-client tzdata ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV TZ=Europe/Rome \
    PYTHONUNBUFFERED=1 \
    SIGILLO_DATA=/data \
    SIGILLO_REPO=/repo

WORKDIR /app
COPY sigillo_archivio /app/sigillo_archivio

RUN mkdir -p /data /repo

CMD ["python", "-m", "sigillo_archivio", "serve"]

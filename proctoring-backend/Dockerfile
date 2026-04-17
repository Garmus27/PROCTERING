FROM python:3.11-slim

WORKDIR /app

# System dependencies para OpenCV y DeepFace
RUN apt-get update && apt-get install -y \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Copiar requirements primero para aprovechar cache de Docker
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Pre-descargar modelos de DeepFace en build time
RUN python -c "from deepface import DeepFace; DeepFace.build_model('Facenet512')" || true

# Copiar código fuente
COPY . .

# Crear directorio de modelos
RUN mkdir -p /app/models

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

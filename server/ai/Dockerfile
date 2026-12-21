FROM python:3.12-slim
WORKDIR /app/ai
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 MUFTARAQ_PRODUCTION=1 MUFTARAQ_DATABASE_PATH=/private/MUFTARAQ.db HF_HOME=/opt/models
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.9.0 && pip install --no-cache-dir -r requirements.txt
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('intfloat/multilingual-e5-large',device='cpu')"
ENV HF_HUB_OFFLINE=1
COPY agent.py app.py ./
USER 10001
EXPOSE 8765
CMD ["python","app.py"]

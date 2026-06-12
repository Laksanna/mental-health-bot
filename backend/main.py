import asyncio
import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

from models.database import init_db
from routers import chat, emotion, history, auth, chat_history
from services.rag_service import initialize_rag


@asynccontextmanager
async def lifespan(app: FastAPI):  # type: ignore[type-arg]
    try:
        logger.info("⚡ Starting Serenity Mental Health Platform …")
        init_db()
        logger.info("✅ Database initialized")

        # Run RAG initialization in a background thread so the server starts IMMEDIATELY.
        # RAG context will be available within ~1–3 min (downloading embedding model).
        # Until then, retrieve_context() gracefully returns "" and the LLM still works.
        asyncio.create_task(asyncio.to_thread(initialize_rag))

        logger.info("✅ Backend ready — http://localhost:8000/docs")
    except Exception as e:
        logger.error("❌ Startup error: %s", e, exc_info=True)
        raise
    yield
    logger.info("Backend shutting down.")


app = FastAPI(
    title="Serenity Mental Health API",
    description="Next-Gen Emotion-Aware Mental Health Support Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chat_history.router)
app.include_router(chat.router)
app.include_router(emotion.router)
app.include_router(history.router)


@app.get("/", tags=["meta"])
async def root():
    return {"service": "Serenity Mental Health API", "status": "running", "docs": "/docs"}


@app.get("/health", tags=["meta"])
async def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")

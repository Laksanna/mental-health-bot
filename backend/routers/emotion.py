"""Emotion router — POST /api/emotion (lightweight, real-time poller)"""

from fastapi import APIRouter
from pydantic import BaseModel

from services.emotion_service import analyze_frame

router = APIRouter(prefix="/api", tags=["emotion"])


class EmotionRequest(BaseModel):
    frame_base64: str


@router.post("/emotion")
async def detect_emotion(request: EmotionRequest):
    return analyze_frame(request.frame_base64)

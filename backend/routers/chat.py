"""Chat router — POST /api/chat"""

import uuid
import logging

from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel
from typing import Optional

from services.response_coordinator import coordinate_response
from services.auth_service import verify_token
from models.database import save_chat_message, touch_chat_session

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["chat"])


class ChatRequest(BaseModel):
    message: str
    frame_base64: str = ""
    session_id: str = ""
    # Chat session tracking (DB-backed)
    chat_session_id: Optional[int] = None
    # Emotion context from frontend
    current_emotion: str = "neutral"
    last_detected_emotion: str = "neutral"
    is_currently_detecting: bool = False
    emotion_retained: bool = False
    confidence: float = 0.0


def _get_user_id_optional(authorization: str = Header(None)) -> Optional[int]:
    """Try to extract user_id from auth header, return None if not present."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        token = authorization.split(" ")[1]
        payload = verify_token(token)
        if payload and "user_id" in payload:
            return payload["user_id"]
    except Exception:
        pass
    return None


@router.post("/chat")
async def chat(request: ChatRequest, authorization: str = Header(None)):
    session_id = request.session_id or str(uuid.uuid4())
    
    # Try to get user_id for message persistence
    user_id = None
    if authorization and authorization.startswith("Bearer "):
        try:
            token = authorization.split(" ")[1]
            payload = verify_token(token)
            if payload and "user_id" in payload:
                user_id = payload["user_id"]
        except Exception:
            pass
    
    try:
        # Save user message to DB if we have a chat session
        if request.chat_session_id and user_id:
            try:
                save_chat_message(
                    session_id=request.chat_session_id,
                    user_id=user_id,
                    role="user",
                    content=request.message.strip(),
                )
            except Exception as e:
                logger.warning("Failed to save user message: %s", e)

        result = await coordinate_response(
            message=request.message,
            frame_base64=request.frame_base64,
            session_id=session_id,
            # Pass emotion context
            current_emotion=request.current_emotion,
            last_detected_emotion=request.last_detected_emotion,
            is_currently_detecting=request.is_currently_detecting,
            emotion_retained=request.emotion_retained,
            confidence=request.confidence,
            user_id=user_id,
        )

        # Save assistant reply to DB if we have a chat session
        if request.chat_session_id and user_id:
            try:
                save_chat_message(
                    session_id=request.chat_session_id,
                    user_id=user_id,
                    role="assistant",
                    content=result["reply"],
                    emotion=result.get("dominant_emotion"),
                    incongruence_level=result.get("incongruence_level", "none"),
                    incongruence_type=result.get("incongruence_type", "congruent"),
                )
                touch_chat_session(request.chat_session_id)
            except Exception as e:
                logger.warning("Failed to save assistant message: %s", e)

        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

"""Chat history router — manage user chat sessions and messages"""

import logging
from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Header

from models.database import (
    create_chat_session,
    get_user_chat_sessions,
    get_chat_session_messages,
    save_chat_message,
    delete_chat_session,
    rename_chat_session,
    touch_chat_session,
)
from services.auth_service import verify_token

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/chat", tags=["chat-history"])


class CreateSessionRequest(BaseModel):
    """Request to create a new chat session."""
    session_name: Optional[str] = "New Chat"


class SaveMessageRequest(BaseModel):
    """Request to save a message."""
    session_id: int
    role: str  # "user" or "assistant"
    content: str
    emotion: Optional[str] = None
    incongruence_level: Optional[str] = "none"
    incongruence_type: Optional[str] = "congruent"


class RenameSessionRequest(BaseModel):
    """Request to rename a session."""
    session_name: str


def get_current_user_id(authorization: str = Header(None)) -> int:
    """Extract and verify JWT token to get user_id."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")
    
    token = authorization.split(" ")[1]
    payload = verify_token(token)
    
    if not payload or "user_id" not in payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    return payload["user_id"]


@router.post("/sessions/create")
async def create_session(request: CreateSessionRequest, user_id: int = Depends(get_current_user_id)):
    """Create a new chat session for the user."""
    try:
        session = create_chat_session(user_id, request.session_name)
        return {
            "session_id": session.id,
            "session_name": session.session_name,
            "created_at": session.created_at.isoformat(),
        }
    except Exception as e:
        logger.error("Failed to create chat session: %s", e)
        raise HTTPException(status_code=500, detail="Failed to create session")


@router.get("/sessions/list")
async def list_sessions(user_id: int = Depends(get_current_user_id)):
    """Get all chat sessions for the user."""
    try:
        sessions = get_user_chat_sessions(user_id)
        return {"sessions": sessions}
    except Exception as e:
        logger.error("Failed to list sessions: %s", e)
        raise HTTPException(status_code=500, detail="Failed to list sessions")


@router.get("/sessions/{session_id}/messages")
async def get_messages(session_id: int, user_id: int = Depends(get_current_user_id)):
    """Get all messages in a chat session."""
    try:
        messages = get_chat_session_messages(session_id, user_id)
        if messages is None:
            raise HTTPException(status_code=403, detail="Access denied")
        return {"messages": messages}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to get messages: %s", e)
        raise HTTPException(status_code=500, detail="Failed to get messages")


@router.post("/messages/save")
async def save_message(request: SaveMessageRequest, user_id: int = Depends(get_current_user_id)):
    """Save a message to a chat session."""
    try:
        message = save_chat_message(
            session_id=request.session_id,
            user_id=user_id,
            role=request.role,
            content=request.content,
            emotion=request.emotion,
            incongruence_level=request.incongruence_level,
            incongruence_type=request.incongruence_type,
        )
        # Touch the session so it sorts to the top
        touch_chat_session(request.session_id)
        return {
            "id": message.id,
            "session_id": message.session_id,
            "role": message.role,
            "created_at": message.created_at.isoformat(),
        }
    except Exception as e:
        logger.error("Failed to save message: %s", e)
        raise HTTPException(status_code=500, detail="Failed to save message")


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: int, user_id: int = Depends(get_current_user_id)):
    """Delete a chat session and all its messages."""
    try:
        success = delete_chat_session(session_id, user_id)
        if not success:
            raise HTTPException(status_code=404, detail="Session not found or access denied")
        return {"deleted": True, "session_id": session_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to delete session: %s", e)
        raise HTTPException(status_code=500, detail="Failed to delete session")


@router.put("/sessions/{session_id}/rename")
async def rename_session(session_id: int, request: RenameSessionRequest, user_id: int = Depends(get_current_user_id)):
    """Rename a chat session."""
    try:
        success = rename_chat_session(session_id, user_id, request.session_name)
        if not success:
            raise HTTPException(status_code=404, detail="Session not found or access denied")
        return {"renamed": True, "session_id": session_id, "session_name": request.session_name}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to rename session: %s", e)
        raise HTTPException(status_code=500, detail="Failed to rename session")

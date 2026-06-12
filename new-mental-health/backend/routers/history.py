"""History router — GET /api/history/{session_id} and /api/history/user/me"""

from fastapi import APIRouter, Depends, Header, HTTPException

from models.database import get_mood_history, get_mood_history_by_user
from services.auth_service import verify_token

router = APIRouter(prefix="/api", tags=["history"])


def _get_user_id(authorization: str = Header(None)) -> int:
    """Extract user_id from JWT token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing authorization")
    token = authorization.split(" ")[1]
    payload = verify_token(token)
    if not payload or "user_id" not in payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["user_id"]


@router.get("/history/user/me")
async def get_user_history(days: int = 7, user_id: int = Depends(_get_user_id)):
    """Get mood history for the authenticated user."""
    entries = get_mood_history_by_user(user_id=user_id, days=days)
    return {"entries": entries, "user_id": user_id, "days": days}


@router.get("/history/{session_id}")
async def get_history(session_id: str, days: int = 7):
    """Legacy: get mood history by session_id."""
    entries = get_mood_history(session_id=session_id, days=days)
    return {"entries": entries, "session_id": session_id, "days": days}

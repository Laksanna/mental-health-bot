"""
Database — SQLAlchemy ORM models + SQLite setup.
Stores mood entries for the 7-day dashboard and user accounts.
"""

import json
import logging
import os
import time
from datetime import datetime, timedelta

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, create_engine, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, relationship

logger = logging.getLogger(__name__)

# Path to old database
OLD_DB_PATH = "./mental_health.db"

DATABASE_URL = "sqlite:///./mental_health.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# _reset_database_on_startup removed — data must persist across restarts.


class User(Base):  # type: ignore[valid-type]
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MoodEntry(Base):  # type: ignore[valid-type]
    __tablename__ = "mood_entries"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(64), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)  # nullable for backward compat
    message = Column(Text, nullable=False)
    dominant_emotion = Column(String(32), nullable=False, default="neutral")
    emotion_scores = Column(Text, nullable=True)  # JSON blob
    hidden_distress = Column(Boolean, default=False)
    incongruence_level = Column(String(32), default="none")  # none, hidden_distress, masked_depression, congruent_crisis
    incongruence_type = Column(String(64), default="congruent")  # Detailed type string
    created_at = Column(DateTime, default=datetime.utcnow)


class ChatSession(Base):  # type: ignore[valid-type]
    """Tracks separate chat conversations per user."""
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    session_name = Column(String(255), default="New Chat")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan")


class ChatMessage(Base):  # type: ignore[valid-type]
    """Store individual chat messages with emotion data."""
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # "user" or "assistant"
    content = Column(Text, nullable=False)
    emotion = Column(String(32), nullable=True)
    incongruence_level = Column(String(32), default="none")
    incongruence_type = Column(String(64), default="congruent")
    created_at = Column(DateTime, default=datetime.utcnow)
    
    session = relationship("ChatSession", back_populates="messages")


def init_db() -> None:
    """Create all tables if they don't exist. Add missing columns for upgrades."""
    Base.metadata.create_all(bind=engine)
    # Add user_id column to mood_entries if it doesn't exist (migration)
    try:
        from sqlalchemy import inspect, text
        inspector = inspect(engine)
        columns = [c['name'] for c in inspector.get_columns('mood_entries')]
        if 'user_id' not in columns:
            with engine.connect() as conn:
                conn.execute(text('ALTER TABLE mood_entries ADD COLUMN user_id INTEGER'))
                conn.commit()
            logger.info("🔄 Added user_id column to mood_entries table")
    except Exception as e:
        logger.debug("Column migration check: %s", e)
    logger.info("✅ Database initialized — tables ready.")


def log_mood_entry(
    session_id: str,
    message: str,
    dominant_emotion: str,
    emotion_scores: dict,
    hidden_distress: bool,
    incongruence_level: str = "none",
    incongruence_type: str = "congruent",
    user_id: int = None,
) -> None:
    """Persist a mood entry with emotional incongruence tracking."""
    db = SessionLocal()
    try:
        entry = MoodEntry(
            session_id=session_id,
            user_id=user_id,
            message=message,
            dominant_emotion=dominant_emotion,
            emotion_scores=json.dumps(emotion_scores),
            hidden_distress=hidden_distress,
            incongruence_level=incongruence_level,
            incongruence_type=incongruence_type,
        )
        db.add(entry)
        db.commit()
        logger.info(
            "💾 Mood entry saved: user=%s, emotion=%s, incongruence=%s, message_len=%d",
            user_id or session_id[:8], dominant_emotion, incongruence_level, len(message)
        )
    except Exception as exc:
        db.rollback()
        logger.error("Failed to log mood entry: %s", exc)
    finally:
        db.close()


def get_mood_history(session_id: str, days: int = 7) -> list:
    """Return mood entries from the last `days` days for a session with incongruence data."""
    db = SessionLocal()
    try:
        cutoff = datetime.utcnow() - timedelta(days=days)
        entries = (
            db.query(MoodEntry)
            .filter(
                MoodEntry.session_id == session_id,
                MoodEntry.created_at >= cutoff,
            )
            .order_by(MoodEntry.created_at.asc())
            .all()
        )
        logger.info(
            "📊 History retrieved: session=%s, days=%d, found=%d entries",
            session_id[:8], days, len(entries)
        )
        return [
            {
                "id": e.id,
                "dominant_emotion": e.dominant_emotion,
                "emotion_scores": json.loads(e.emotion_scores) if e.emotion_scores else {},
                "hidden_distress": e.hidden_distress,
                "incongruence_level": getattr(e, 'incongruence_level', 'none'),  # Backward compat
                "incongruence_type": getattr(e, 'incongruence_type', 'congruent'),  # Backward compat
                "created_at": e.created_at.isoformat(),
                "message_preview": (e.message[:60] + "…") if len(e.message) > 60 else e.message,
            }
            for e in entries
        ]
    finally:
        db.close()


def get_mood_history_by_user(user_id: int, days: int = 7) -> list:
    """Return mood entries from the last `days` days for a specific user."""
    db = SessionLocal()
    try:
        cutoff = datetime.utcnow() - timedelta(days=days)
        entries = (
            db.query(MoodEntry)
            .filter(
                MoodEntry.user_id == user_id,
                MoodEntry.created_at >= cutoff,
            )
            .order_by(MoodEntry.created_at.asc())
            .all()
        )
        logger.info(
            "📊 History retrieved: user_id=%d, days=%d, found=%d entries",
            user_id, days, len(entries)
        )
        return [
            {
                "id": e.id,
                "dominant_emotion": e.dominant_emotion,
                "emotion_scores": json.loads(e.emotion_scores) if e.emotion_scores else {},
                "hidden_distress": e.hidden_distress,
                "incongruence_level": getattr(e, 'incongruence_level', 'none'),
                "incongruence_type": getattr(e, 'incongruence_type', 'congruent'),
                "created_at": e.created_at.isoformat(),
                "message_preview": (e.message[:60] + "…") if len(e.message) > 60 else e.message,
            }
            for e in entries
        ]
    finally:
        db.close()


# Chat session management functions
def create_chat_session(user_id: int, session_name: str = "New Chat") -> "ChatSession":
    """Create a new chat session for a user."""
    db = SessionLocal()
    try:
        session = ChatSession(user_id=user_id, session_name=session_name)
        db.add(session)
        db.commit()
        db.refresh(session)
        logger.info("✅ Chat session created: user_id=%d, session_id=%d", user_id, session.id)
        return session
    except Exception as e:
        db.rollback()
        logger.error("Failed to create chat session: %s", e)
        raise
    finally:
        db.close()


def save_chat_message(session_id: int, user_id: int, role: str, content: str, 
                     emotion: str = None, incongruence_level: str = "none", 
                     incongruence_type: str = "congruent") -> "ChatMessage":
    """Save a message to a chat session."""
    db = SessionLocal()
    try:
        message = ChatMessage(
            session_id=session_id,
            user_id=user_id,
            role=role,
            content=content,
            emotion=emotion,
            incongruence_level=incongruence_level,
            incongruence_type=incongruence_type,
        )
        db.add(message)
        db.commit()
        db.refresh(message)
        logger.info("💬 Message saved: session=%d, role=%s, len=%d", session_id, role, len(content))
        return message
    except Exception as e:
        db.rollback()
        logger.error("Failed to save chat message: %s", e)
        raise
    finally:
        db.close()


def get_user_chat_sessions(user_id: int) -> list:
    """Get all chat sessions for a user, ordered by most recent."""
    db = SessionLocal()
    try:
        sessions = (
            db.query(ChatSession)
            .filter(ChatSession.user_id == user_id)
            .order_by(ChatSession.updated_at.desc())
            .all()
        )
        result = [
            {
                "id": s.id,
                "session_name": s.session_name,
                "created_at": s.created_at.isoformat(),
                "updated_at": s.updated_at.isoformat(),
                "message_count": len(s.messages),
                "last_message": s.messages[-1].content[:60] + "…" if s.messages else "",
            }
            for s in sessions
        ]
        logger.info("📋 Retrieved %d chat sessions for user %d", len(result), user_id)
        return result
    finally:
        db.close()


def get_chat_session_messages(session_id: int, user_id: int) -> list:
    """Get all messages in a chat session (with access control)."""
    db = SessionLocal()
    try:
        session = db.query(ChatSession).filter(
            ChatSession.id == session_id,
            ChatSession.user_id == user_id
        ).first()
        
        if not session:
            logger.warning("Access denied: user %d tried to access session %d", user_id, session_id)
            return []
        
        messages = [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "emotion": m.emotion,
                "incongruence_level": m.incongruence_level,
                "incongruence_type": m.incongruence_type,
                "created_at": m.created_at.isoformat(),
            }
            for m in session.messages
        ]
        return messages
    finally:
        db.close()


def delete_chat_session(session_id: int, user_id: int) -> bool:
    """Delete a chat session and all its messages (with access control)."""
    db = SessionLocal()
    try:
        session = db.query(ChatSession).filter(
            ChatSession.id == session_id,
            ChatSession.user_id == user_id
        ).first()
        
        if not session:
            logger.warning("Delete denied: user %d tried to delete session %d", user_id, session_id)
            return False
        
        db.delete(session)  # cascade deletes messages
        db.commit()
        logger.info("🗑️ Chat session %d deleted for user %d", session_id, user_id)
        return True
    except Exception as e:
        db.rollback()
        logger.error("Failed to delete chat session: %s", e)
        return False
    finally:
        db.close()


def rename_chat_session(session_id: int, user_id: int, new_name: str) -> bool:
    """Rename a chat session (with access control)."""
    db = SessionLocal()
    try:
        session = db.query(ChatSession).filter(
            ChatSession.id == session_id,
            ChatSession.user_id == user_id
        ).first()
        
        if not session:
            logger.warning("Rename denied: user %d tried to rename session %d", user_id, session_id)
            return False
        
        session.session_name = new_name
        session.updated_at = datetime.utcnow()
        db.commit()
        logger.info("✏️ Chat session %d renamed to '%s'", session_id, new_name)
        return True
    except Exception as e:
        db.rollback()
        logger.error("Failed to rename chat session: %s", e)
        return False
    finally:
        db.close()


def touch_chat_session(session_id: int) -> None:
    """Update the updated_at timestamp of a chat session."""
    db = SessionLocal()
    try:
        session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
        if session:
            session.updated_at = datetime.utcnow()
            db.commit()
    except Exception as e:
        db.rollback()
        logger.error("Failed to touch chat session: %s", e)
    finally:
        db.close()

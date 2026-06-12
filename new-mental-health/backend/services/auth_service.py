"""
Auth Service — User registration, login, password hashing, JWT tokens
"""

import logging
from datetime import datetime, timedelta
from typing import Optional
import bcrypt

from jose import JWTError, jwt
from models.database import SessionLocal, User

logger = logging.getLogger(__name__)

# JWT settings
SECRET_KEY = "your-secret-key-change-in-production"  # TODO: Move to environment variable
ALGORITHM = "HS256"
TOKEN_EXPIRATION_MINUTES = 60 * 24 * 7  # 7 days


def hash_password(password: str) -> str:
    """Hash a plain text password using bcrypt."""
    # Truncate password to 72 bytes (bcrypt limit)
    pwd_bytes = password[:72].encode('utf-8')
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pwd_bytes, salt).decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain text password against a hash."""
    pwd_bytes = plain_password[:72].encode('utf-8')
    return bcrypt.checkpw(pwd_byte
                          s, hashed_password.encode('utf-8'))


def create_access_token(user_id: int, email: str, expires_delta: Optional[timedelta] = None) -> str:
    """Create a JWT access token."""
    if expires_delta is None:
        expires_delta = timedelta(minutes=TOKEN_EXPIRATION_MINUTES)

    expire = datetime.utcnow() + expires_delta
    to_encode = {"user_id": user_id, "email": email, "exp": expire}

    try:
        encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
        return encoded_jwt
    except Exception as exc:
        logger.error("Failed to create JWT token: %s", exc)
        raise


def verify_token(token: str) -> Optional[dict]:
    """Verify a JWT token and return the payload."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError as exc:
        logger.warning("Invalid token: %s", exc)
        return None


def register_user(email: str, name: str, password: str) -> Optional[User]:
    """Register a new user."""
    db = SessionLocal()
    try:
        # Check if user already exists
        existing_user = db.query(User).filter(User.email == email).first()
        if existing_user:
            logger.warning("User registration failed: email already exists (%s)", email)
            return None

        # Create new user
        hashed_pw = hash_password(password)
        user = User(email=email, name=name, password_hash=hashed_pw)

        db.add(user)
        db.commit()
        db.refresh(user)

        logger.info("✅ User registered: %s (%s)", email, name)
        return user
    except Exception as exc:
        db.rollback()
        logger.error("❌ User registration error: %s", exc, exc_info=True)
        raise  # Re-raise so caller can handle
    finally:
        db.close()


def authenticate_user(email: str, password: str) -> Optional[User]:
    """Authenticate a user with email and password."""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            logger.warning("Login failed: user not found (%s)", email)
            return None

        if not verify_password(password, user.password_hash):
            logger.warning("Login failed: incorrect password (%s)", email)
            return None

        logger.info("✅ User logged in: %s", email)
        return user
    except Exception as exc:
        logger.error("Login failed: %s", exc)
        return None
    finally:
        db.close()


def get_user_by_id(user_id: int) -> Optional[User]:
    """Get a user by ID."""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id).first()
        return user
    except Exception as exc:
        logger.error("Failed to get user: %s", exc)
        return None
    finally:
        db.close()

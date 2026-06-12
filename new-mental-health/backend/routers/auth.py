"""Auth router — POST /api/auth/register, /api/auth/login"""

import logging
from pydantic import BaseModel, EmailStr
from fastapi import APIRouter, HTTPException

from services.auth_service import (
    register_user,
    authenticate_user,
    create_access_token,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    """Request body for user registration."""
    email: EmailStr
    name: str
    password: str


class LoginRequest(BaseModel):
    """Request body for user login."""
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    """Response body for successful auth."""
    access_token: str
    token_type: str
    user: dict  # {id, email, name}


@router.post("/register")
async def register(request: RegisterRequest):
    """Register a new user."""
    try:
        # Validate password length
        if len(request.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        
        if len(request.password) > 72:
            raise HTTPException(status_code=400, detail="Password must be no more than 72 characters")

        if len(request.name) < 2:
            raise HTTPException(status_code=400, detail="Name must be at least 2 characters")

        # Register user (may raise ValueError if email exists or database error)
        user = register_user(
            email=request.email,
            name=request.name,
            password=request.password
        )

        if not user:
            raise HTTPException(status_code=409, detail="Email already registered")

        # Create token
        token = create_access_token(user.id, user.email)

        return AuthResponse(
            access_token=token,
            token_type="bearer",
            user={
                "id": user.id,
                "email": user.email,
                "name": user.name,
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Registration error: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail="Registration failed")


@router.post("/login")
async def login(request: LoginRequest):
    """Authenticate user and return JWT token."""
    try:
        # Authenticate user
        user = authenticate_user(
            email=request.email,
            password=request.password
        )

        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password")

        # Create token
        token = create_access_token(user.id, user.email)

        return AuthResponse(
            access_token=token,
            token_type="bearer",
            user={
                "id": user.id,
                "email": user.email,
                "name": user.name,
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Login error: %s", exc)
        raise HTTPException(status_code=500, detail="Login failed")


@router.post("/verify")
async def verify_token(token: str):
    """Verify a JWT token (for testing)."""
    from services.auth_service import verify_token as verify_jwt
    
    try:
        payload = verify_jwt(token)
        if not payload:
            raise HTTPException(status_code=401, detail="Invalid or expired token")

        return {
            "valid": True,
            "user_id": payload.get("user_id"),
            "email": payload.get("email"),
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Token verification error: %s", exc)
        raise HTTPException(status_code=500, detail="Verification failed")

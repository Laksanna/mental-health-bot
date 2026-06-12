"""
ResponseCoordinator — orchestrates the full request lifecycle:
1. CrisisFilter (safety-first)
2. DeepFace emotion detection
3. Text sentiment (VADER)
4. Emotion Fusion → Hidden Distress flag
5. RAG context retrieval
6. LLM response generation
7. Mood entry logging
"""

import logging

from services.crisis_filter import check_crisis
from services.emotion_service import analyze_frame
from services.llm_service import get_llm_response
from services.rag_service import retrieve_context
from models.database import log_mood_entry

logger = logging.getLogger(__name__)

NEGATIVE_FACE_EMOTIONS = {"sad", "fear", "angry", "disgust"}
POSITIVE_FACE_EMOTIONS = {"happy", "surprise"}

# Severity levels for emotional incongruence
INCONGRUENCE_NONE = "none"
INCONGRUENCE_HIDDEN_DISTRESS = "hidden_distress"  # Sad + Positive words (medium risk)
INCONGRUENCE_MASKED_DEPRESSION = "masked_depression"  # Happy + Dark words (high risk)
INCONGRUENCE_CONGRUENT_CRISIS = "congruent_crisis"  # Both negative (CRITICAL)


def _get_text_sentiment(text: str) -> str:
    """Classify text as positive, negative, or neutral using VADER."""
    try:
        from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

        scores = SentimentIntensityAnalyzer().polarity_scores(text)
        if scores["compound"] >= 0.05:
            return "positive"
        if scores["compound"] <= -0.05:
            return "negative"
        return "neutral"
    except Exception as exc:
        logger.warning("VADER sentiment error: %s", exc)
        return "neutral"


def _detect_emotional_incongruence(
    facial_emotion: str, text_sentiment: str, message: str = ""
) -> tuple[str, str]:
    """
    Detect emotional incongruence between facial expression and text sentiment.
    Returns (severity_level, description).
    
    Severity Levels:
    - CONGRUENT_CRISIS: Both facial & text negative (🚨 CRITICAL)
    - MASKED_DEPRESSION: Happy/Neutral face + Negative text (⚠️ HIGH)
    - HIDDEN_DISTRESS: Negative face + Positive/Neutral text (⚠️ MEDIUM)
    - NONE: Normal alignment
    """
    facial_emotion_lower = facial_emotion.lower()
    
    # Check for high-risk keywords in message
    crisis_keywords = {"die", "suicide", "kill myself", "end it", "worthless", 
                       "nobody cares", "nobody wants me", "should be dead", "no point"}
    has_crisis_language = any(word in message.lower() for word in crisis_keywords)
    
    # ──────────────────────────────────────────────────────────────────────
    # CASE 1: CONGRUENT_CRISIS (Both signals negative) 🚨 HIGHEST RISK
    # ──────────────────────────────────────────────────────────────────────
    if facial_emotion_lower in NEGATIVE_FACE_EMOTIONS and text_sentiment == "negative":
        if has_crisis_language:
            logger.critical(
                "🚨🚨🚨 CONGRUENT_CRISIS DETECTED: Both facial='%s' AND text='negative' + crisis language",
                facial_emotion
            )
            return INCONGRUENCE_CONGRUENT_CRISIS, "congruent_crisis_with_language"
        else:
            logger.warning(
                "🚨 CONGRUENT_CRISIS DETECTED: Both facial='%s' AND text='negative'",
                facial_emotion
            )
            return INCONGRUENCE_CONGRUENT_CRISIS, "congruent_crisis"
    
    # ──────────────────────────────────────────────────────────────────────
    # CASE 2: MASKED_DEPRESSION (Happy/Neutral face + Dark words) ⚠️ HIGH RISK
    # ──────────────────────────────────────────────────────────────────────
    if facial_emotion_lower in POSITIVE_FACE_EMOTIONS and text_sentiment == "negative":
        if has_crisis_language:
            logger.warning(
                "⚠️⚠️ MASKED_DEPRESSION DETECTED: Happy face='%s' but negative text + CRISIS LANGUAGE",
                facial_emotion
            )
            return INCONGRUENCE_MASKED_DEPRESSION, "masked_depression_with_crisis"
        else:
            logger.warning(
                "⚠️ MASKED_DEPRESSION DETECTED: Happy face='%s' but negative text",
                facial_emotion
            )
            return INCONGRUENCE_MASKED_DEPRESSION, "masked_depression"
    
    if facial_emotion_lower == "neutral" and text_sentiment == "negative":
        if has_crisis_language:
            logger.warning(
                "⚠️⚠️ MASKED_DEPRESSION DETECTED: Neutral face but negative text + CRISIS LANGUAGE"
            )
            return INCONGRUENCE_MASKED_DEPRESSION, "masked_depression_with_crisis"
        else:
            logger.warning(
                "⚠️ MASKED_DEPRESSION DETECTED: Neutral face but negative text"
            )
            return INCONGRUENCE_MASKED_DEPRESSION, "masked_depression"
    
    # ──────────────────────────────────────────────────────────────────────
    # CASE 3: HIDDEN_DISTRESS (Negative face + Positive/Neutral words) ⚠️ MEDIUM RISK
    # ──────────────────────────────────────────────────────────────────────
    if facial_emotion_lower in NEGATIVE_FACE_EMOTIONS and text_sentiment in ("positive", "neutral"):
        logger.warning(
            "⚠️ HIDDEN_DISTRESS DETECTED: Facial='%s' but text='%s'",
            facial_emotion,
            text_sentiment,
        )
        return INCONGRUENCE_HIDDEN_DISTRESS, "hidden_distress"
    
    # ──────────────────────────────────────────────────────────────────────
    # CASE 4: No incongruence detected (Normal alignment)
    # ──────────────────────────────────────────────────────────────────────
    return INCONGRUENCE_NONE, "congruent"


def _detect_hidden_distress(
    facial_emotion: str, text_sentiment: str, is_emotion_retained: bool = False
) -> bool:
    """
    Legacy compatibility function. Returns True for any incongruence.
    """
    incongruence_level, _ = _detect_emotional_incongruence(facial_emotion, text_sentiment)
    return incongruence_level != INCONGRUENCE_NONE


async def coordinate_response(
    message: str,
    frame_base64: str,
    session_id: str,
    # Emotion context from frontend (camera state awareness)
    current_emotion: str = "neutral",
    last_detected_emotion: str = "neutral",
    is_currently_detecting: bool = False,
    emotion_retained: bool = False,
    confidence: float = 0.0,
    user_id: int = None,
) -> dict:
    """
    Full request pipeline with emotion context awareness.
    Returns a structured response dict.
    
    Emotion Strategy:
    1. If camera is ON (is_currently_detecting): Use live emotion from frame analysis
    2. If camera is OFF (emotion_retained): Use last detected emotion (retained)
    3. Combine with text sentiment to detect hidden distress
    """

    # ── 1. Crisis Filter (ALWAYS FIRST) ─────────────────────────────────────
    crisis = check_crisis(message)
    if crisis["is_crisis"]:
        return {
            "reply": crisis["message"],
            "is_crisis": True,
            "helplines": crisis["helplines"],
            "dominant_emotion": "fear",
            "emotion_scores": {
                "happy": 0,
                "sad": 10,
                "angry": 5,
                "fear": 85,
                "surprise": 0,
                "disgust": 0,
                "neutral": 0,
            },
            "face_bbox": {},
            "hidden_distress": False,
            "text_sentiment": "negative",
            "session_id": session_id,
        }

    # ── 2. Emotion Detection & Context ───────────────────────────────────────
    # Determine which emotion to use: live detection vs retained
    emotion_data = {
        "dominant_emotion": "neutral",
        "emotion_scores": {
            "happy": 0,
            "sad": 0,
            "angry": 0,
            "fear": 0,
            "surprise": 0,
            "disgust": 0,
            "neutral": 100,
        },
        "face_bbox": {"x": 0, "y": 0, "w": 0, "h": 0},
    }
    
    if is_currently_detecting and frame_base64:
        # 📹 Camera is ON — analyze the frame
        emotion_data = analyze_frame(frame_base64)
        logger.info("📹 Live detection active — using current frame emotion")
    elif emotion_retained:
        # 🎬 Camera is OFF — use retained emotion from last detection
        emotion_data["dominant_emotion"] = last_detected_emotion
        logger.info(
            "🎬 Camera OFF — using retained emotion: '%s'", last_detected_emotion
        )
    else:
        # 😶 No camera ever used — default to neutral (emotion_scores already set above)
        logger.info("😶 No facial emotion context available — using neutral")

    dominant_emotion: str = emotion_data.get("dominant_emotion", "neutral")
    emotion_scores: dict = emotion_data.get("emotion_scores", {})

    # ── 3. Text Sentiment ────────────────────────────────────────────────────
    text_sentiment = _get_text_sentiment(message)
    logger.info("📝 Text sentiment: '%s'", text_sentiment)

    # ── 4. Emotion Fusion & Incongruence Detection ────────────────────────
    # Detect emotional incongruence with severity levels
    incongruence_level, incongruence_type = _detect_emotional_incongruence(dominant_emotion, text_sentiment, message)
    hidden_distress = incongruence_level != INCONGRUENCE_NONE
    
    # Log the incongruence result
    if incongruence_level == INCONGRUENCE_CONGRUENT_CRISIS:
        logger.critical(
            "🚨🚨🚨 CONGRUENT_CRISIS: Facial='%s' + Text='%s' (type: %s)",
            dominant_emotion, text_sentiment, incongruence_type
        )
    elif incongruence_level == INCONGRUENCE_MASKED_DEPRESSION:
        logger.warning(
            "⚠️⚠️ MASKED_DEPRESSION: Facial='%s' + Text='%s' (type: %s)",
            dominant_emotion, text_sentiment, incongruence_type
        )
    elif incongruence_level == INCONGRUENCE_HIDDEN_DISTRESS:
        logger.warning(
            "⚠️ HIDDEN_DISTRESS: Facial='%s' + Text='%s' (type: %s)",
            dominant_emotion, text_sentiment, incongruence_type
        )

    # ── 5. RAG Retrieval ─────────────────────────────────────────────────────
    # Include context about emotion state in query
    emotion_context = "retained sentiment" if emotion_retained else "current emotion"
    rag_query = f"{message} {dominant_emotion} ({emotion_context}) coping support therapy"
    rag_context = retrieve_context(rag_query)

    # ── 6. LLM Response ──────────────────────────────────────────────────────
    # Add context about emotion state and incongruence to LLM
    emotion_status = "camera is off (using previous emotion)" if emotion_retained else "live emotion detection"
    reply = get_llm_response(
        message=message,
        emotion=dominant_emotion,
        rag_context=rag_context,
        session_id=session_id,
        hidden_distress=hidden_distress,
        emotion_status=emotion_status,
        incongruence_level=incongruence_level,
        incongruence_type=incongruence_type,
    )

    # ── 7. Persist Mood Entry ────────────────────────────────────────────────
    try:
        log_mood_entry(
            session_id=session_id,
            message=message,
            dominant_emotion=dominant_emotion,
            emotion_scores=emotion_scores,
            hidden_distress=hidden_distress,
            incongruence_level=incongruence_level,
            incongruence_type=incongruence_type,
            user_id=user_id,
        )
    except Exception as exc:
        logger.warning("Mood logging failed: %s", exc)

    return {
        "reply": reply,
        "is_crisis": False,
        "helplines": [],
        "dominant_emotion": dominant_emotion,
        "emotion_scores": emotion_scores,
        "face_bbox": emotion_data.get("face_bbox", {}),
        "hidden_distress": hidden_distress,
        "text_sentiment": text_sentiment,
        "emotion_retained": emotion_retained,
        "incongruence_level": incongruence_level,  # NEW: Severity level
        "incongruence_type": incongruence_type,    # NEW: Type of incongruence
        "session_id": session_id,
    }

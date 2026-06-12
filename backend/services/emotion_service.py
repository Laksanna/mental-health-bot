import base64
import io
import logging
from typing import Optional

import numpy as np
from PIL import Image
import cv2
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing.image import img_to_array

logger = logging.getLogger(__name__)

# Emotion labels (assuming standard FER2013 emotions)
EMOTION_LABELS = ['angry', 'disgust', 'fear', 'happy', 'sad', 'surprise', 'neutral']
MODEL_PATH = 'models/emotion_mobilenet.h5'
model = load_model(MODEL_PATH)
logger.info("✅ Model loaded successfully from %s", MODEL_PATH)


def _get_confidence_level(emotion_scores: dict, dominant_emotion: str) -> float:
    return emotion_scores.get(dominant_emotion, 0.0)

def analyze_frame(frame_base64: str) -> dict:
    """
    Analyze a base64-encoded image using emotion_mobilenet.h5.
    Assumes the image contains a face.
    """
    if not frame_base64:
        raise ValueError("Empty frame provided")

    try:
        # Strip data URI prefix if present
        if "," in frame_base64:
            frame_base64 = frame_base64.split(",", 1)[1]

        # Decode base64 → PIL Image → numpy array (RGB)
        img_bytes = base64.b64decode(frame_base64)
        img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
        img_array = np.array(img)

        logger.info("🔍 Frame received — shape: %s", img_array.shape)

        # Preprocess for model
        input_tensor = preprocess_image(img_array)

        # Predict
        predictions = model.predict(input_tensor)[0]  # shape (7,)

        # Convert to dict
        emotion_scores = {EMOTION_LABELS[i]: float(predictions[i] * 100) for i in range(len(EMOTION_LABELS))}

        # Find dominant
        dominant_emotion = EMOTION_LABELS[np.argmax(predictions)]

        logger.info(
            "🎭 dominant_emotion='%s' | scores=%s",
            dominant_emotion,
            {k: round(v, 1) for k, v in emotion_scores.items()},
        )

        # Get confidence level for the dominant emotion
        confidence = _get_confidence_level(emotion_scores, dominant_emotion)

        # No face bbox since no detection
        face_bbox = {"x": 0, "y": 0, "w": 0, "h": 0}

        return {
            "success": True,
            "dominant_emotion": dominant_emotion,
            "emotion_scores": emotion_scores,
            "face_bbox": face_bbox,
            "confidence": round(confidence, 2),
            "raw_emotion": dominant_emotion,
        }

    except Exception as exc:
        logger.error("❌ Analysis FAILED: %s", exc, exc_info=True)
        raise


def preprocess_image(img_array):
    
    gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
    
    resized = cv2.resize(gray, (48, 48))
    
    normalized = resized.astype('float32') / 255.0

    input_tensor = np.expand_dims(normalized, axis=[0, -1])
    return input_tensor
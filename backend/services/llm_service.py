"""
LLM Service — LangChain + Groq (LLaMA 3 70B).
Maintains per-session ChatMessageHistory so the AI remembers context.
"""

import logging
from typing import Dict, List

logger = logging.getLogger(__name__)

# ── In-memory session store ──────────────────────────────────────────────────
_session_histories: Dict[str, List] = {}

SYSTEM_PROMPT = """\
You are Serenity, a warm and empathetic AI mental health support companion.
You are trained in evidence-based therapeutic techniques including CBT, DBT, \
mindfulness, and positive psychology.

Your core guidelines:
• Always respond with genuine warmth, empathy, and non-judgment.
• Use active listening — reflect feelings and validate emotions before offering advice.
• Never diagnose, prescribe, or replace a licensed therapist.
• Gently encourage professional help when distress is significant.
• Based on the input the output size has to be varied and don't always reply in large texts(for simple text like 'hi' or 'how are you').
• Keep responses conversational and focused (2-4 short paragraphs maximum).
• Remember earlier parts of the conversation and personalise your responses.
• When given RAG therapeutic context, weave it naturally into your response.
• When the user's facial expression conflicts with their words, acknowledge \
  both gently and with curiosity, not accusation.
"""


def get_llm_response(
    message: str,
    emotion: str,
    rag_context: str,
    session_id: str,
    hidden_distress: bool = False,
    emotion_status: str = "live emotion detection",
    incongruence_level: str = "none",
    incongruence_type: str = "congruent",
) -> str:
    """
    Build a context-aware prompt and call the Groq LLM.
    Falls back to a rule-based response if no API key is present.
    
    emotion_status: Indicates whether emotion is "live" or "retained" (camera state)
    incongruence_level: Severity of emotional incongruence (congruent_crisis, masked_depression, hidden_distress, none)
    incongruence_type: Type of incongruence detected
    """
    import os

    api_key = os.getenv("GROQ_API_KEY", "")
    if not api_key:
        logger.warning("GROQ_API_KEY not set — using fallback responses.")
        return _fallback_response(emotion, hidden_distress)

    try:
        from langchain_groq import ChatGroq
        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

        llm = ChatGroq(
            model="llama-3.3-70b-versatile",
            temperature=0.72,
            api_key=api_key,
        )

        # Build user prompt with emotion + RAG context + camera status + incongruence awareness
        hidden_note = (
            "\n[Internal note: The user's facial expression suggests hidden distress — "
            "be especially gentle and invite them to share more.]\n"
            if hidden_distress
            else ""
        )
        context_section = (
            f"\n\nRelevant therapeutic context from knowledge base:\n{rag_context}"
            if rag_context
            else ""
        )
        
        # Include camera status context (live vs retained)
        camera_note = (
            f"\n[Camera status: {emotion_status}]"
            if emotion_status != "live emotion detection"
            else ""
        )
        
        # Build incongruence-specific guidance for the LLM
        incongruence_note = ""
        if incongruence_level == "congruent_crisis":
            incongruence_note = (
                "\n[⚠️ CRITICAL: Both facial expression and message text indicate severe distress. "
                "The user may be in crisis. Respond with immediate concern, validate their pain, "
                "and gently suggest professional crisis resources if appropriate. "
                "Ask directly if they're having thoughts of self-harm.]"
            )
        elif incongruence_level == "masked_depression":
            incongruence_note = (
                "\n[⚠️ HIGH PRIORITY: The user appears to be smiling/neutral facially, but their words "
                "reveal deep pain or hopelessness (masked depression — 'smiling depression'). "
                "This is clinically very important. Gently acknowledge the contradiction: "
                "'I notice your words suggest you're struggling more than your expression shows. "
                "It's okay to not be okay.' Then ask open questions to explore the inner experience.]"
            )
        elif incongruence_level == "hidden_distress":
            incongruence_note = (
                "\n[⚠️ MEDIUM PRIORITY: The user's facial expression shows distress, but their words are "
                "more positive or dismissive ('I'm fine'). They may be masking emotional pain verbally. "
                "Gently probe: 'Your face tells me something deeper might be going on. "
                "It's safe to share — what's really happening inside?']"
            )

        user_prompt = (
            f"The user says: \"{message}\"\n"
            f"Their facial emotion (detected by camera): {emotion}.{hidden_note}"
            f"{incongruence_note}"
            f"{camera_note}"
            f"{context_section}\n\n"
            "Please respond with empathy and therapeutic support."
        )

        # Retrieve and update history
        history = _session_histories.get(session_id, [])
        messages = [SystemMessage(content=SYSTEM_PROMPT)] + history + [
            HumanMessage(content=user_prompt)
        ]

        response = llm.invoke(messages)
        reply: str = response.content

        # Persist history (keep last 20 messages = 10 exchanges)
        history.append(HumanMessage(content=user_prompt))
        history.append(AIMessage(content=reply))
        _session_histories[session_id] = history[-20:]

        return reply

    except Exception as exc:
        logger.error("LLM error: %s", exc)
        return _fallback_response(emotion, hidden_distress, incongruence_level)


def _fallback_response(emotion: str, hidden_distress: bool, incongruence_level: str = "none") -> str:
    """Rule-based fallback when the LLM is unavailable."""
    responses = {
        "happy": (
            "I'm really glad you're feeling positive! "
            "It's wonderful to have moments of joy. Would you like to share what's bringing you happiness today?"
        ),
        "sad": (
            "I hear you, and I'm right here with you. "
            "It's completely okay to feel sad — your feelings are valid. "
            "Would you feel comfortable sharing what's been weighing on your heart?"
        ),
        "angry": (
            "I can sense that frustration, and it makes sense to feel that way. "
            "Anger often carries an important message. "
            "What's been happening that's stirred up these feelings?"
        ),
        "fear": (
            "Feeling anxious or afraid can be so overwhelming. "
            "You're safe here. Let's take a slow breath together. "
            "Can you tell me what's been worrying you?"
        ),
        "surprise": (
            "Life can catch us off guard sometimes! How are you processing what happened? "
            "I'm here to listen if you'd like to talk through it."
        ),
        "disgust": (
            "That sounds really difficult to experience. "
            "Your feelings are completely valid. "
            "Would you like to share more about what's going on?"
        ),
        "neutral": (
            "I'm here and fully present for you. "
            "Feel free to share whatever's on your mind — there's no right or wrong way to start."
        ),
    }

    base = responses.get(emotion.lower(), responses["neutral"])

    # Append severity-specific guidance based on incongruence level
    if incongruence_level == "congruent_crisis":
        base = (
            "I'm genuinely concerned about you right now. "
            "Both your expression and your words tell me you're in real pain. "
            + base +
            "\n\nIf you're having thoughts of harming yourself, please reach out to a crisis line: "
            "988 (Suicide & Crisis Lifeline in US) or text HOME to 741741."
        )
    elif incongruence_level == "masked_depression":
        base = (
            "I notice something important: You seem to be presenting as okay on the surface, "
            "but your words suggest you're struggling deeply. This is real, and it matters. "
            + base +
            "\n\nIt's okay to not be okay. Many people experience 'smiling depression' — "
            "appearing fine while hurting inside. You deserve support for what you're truly feeling."
        )
    elif incongruence_level == "hidden_distress":
        base = (
            "I notice your expression shows you're dealing with something difficult, "
            "but your words suggest you're downplaying it. That's a pattern many people have. "
            + base +
            "\n\nIt's safe here to be honest about what's really going on. "
            "What are you actually feeling beneath the surface?"
        )
    elif hidden_distress:
        # Fallback for legacy hidden_distress flag
        base = (
            "I notice you might be carrying more than you're letting on right now, and that's okay. "
            + base
            + "\nYou don't have to be okay here. This is a safe space."
        )

    base += (
        "\n\n*(Full AI responses require a GROQ_API_KEY. "
        "Add it to backend/.env to unlock the complete experience.)*"
    )
    return base


def clear_session(session_id: str) -> None:
    """Clear conversation history for a given session."""
    _session_histories.pop(session_id, None)

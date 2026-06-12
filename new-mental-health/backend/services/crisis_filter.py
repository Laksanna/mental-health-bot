"""
CrisisFilter — First-pass safety layer.
This ALWAYS runs before any LLM call.
"""

from typing import TypedDict, List, Optional

CRISIS_KEYWORDS = [
    "want to die", "want to end my life", "kill myself", "killing myself",
    "end my life", "suicide", "suicidal", "i want to kill",
    "going to kill myself", "i'm going to die", "better off dead",
    "no reason to live", "can't go on", "can't take it anymore",
    "end it all", "hurt myself", "self harm", "self-harm",
    "cut myself", "overdose", "hopeless", "worthless",
    "nobody cares about me", "disappear forever", "don't want to be here",
    "not worth living", "give up on life", "end everything",
]

SAFETY_MESSAGE = """💙 **I hear you, and I want you to know — you are not alone.**

What you're feeling right now is real and valid. Please reach out to a trained crisis counsellor immediately. They are there for you, right now, at no cost.

**You matter. Help is available. This moment will pass.**

Please use one of the helplines below — they are confidential and available 24/7.
"""

HELPLINES = [
    {
        "name": "iCall (India)",
        "number": "9152987821",
        "hours": "Mon–Sat, 8 AM – 10 PM",
        "type": "Call / WhatsApp",
    },
    {
        "name": "Vandrevala Foundation",
        "number": "1860-2662-345",
        "hours": "24 / 7",
        "type": "Call",
    },
    {
        "name": "NIMHANS Helpline",
        "number": "080-46110007",
        "hours": "24 / 7",
        "type": "Call",
    },
    {
        "name": "Snehi",
        "number": "044-24640050",
        "hours": "Mon–Sat, 8 AM – 10 PM",
        "type": "Call",
    },
    {
        "name": "iCall Email Support",
        "number": "icall@tiss.edu",
        "hours": "Mon–Sat, 8 AM – 10 PM",
        "type": "Email",
    },
]


class CrisisResult(TypedDict):
    is_crisis: bool
    message: str
    helplines: List[dict]
    triggered_by: Optional[str]


def check_crisis(text: str) -> CrisisResult:
    """
    Check if the user's message contains crisis indicators.
    Returns immediately without any LLM involvement.
    """
    normalized = text.lower().strip()
    for keyword in CRISIS_KEYWORDS:
        if keyword in normalized:
            return {
                "is_crisis": True,
                "message": SAFETY_MESSAGE,
                "helplines": HELPLINES,
                "triggered_by": keyword,
            }
    return {
        "is_crisis": False,
        "message": "",
        "helplines": [],
        "triggered_by": None,
    }

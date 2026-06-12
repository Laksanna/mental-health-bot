# Serenity — Next-Gen Emotion-Aware Mental Health Platform

A full-stack AI-powered mental health support platform with real-time facial emotion recognition, empathetic LLM responses, and mood tracking.

## Quick Start

### 1. Backend Setup

```bash
cd backend

# Create a virtual environment (recommended)
python -m venv venv
venv\Scripts\activate   # Windows

# Install dependencies (~5-10 min — TensorFlow + DeepFace)
pip install -r requirements.txt

# Configure environment
copy .env.example .env
# Edit .env and add your GROQ_API_KEY (free at console.groq.com)

# Start the API server
uvicorn main:app --reload --port 8000
```

Swagger docs: http://localhost:8000/docs

### 2. Frontend Setup

```bash
cd frontend

npm install
npm run dev
```

App: http://localhost:5173

---

## Architecture

```
User Browser
    │
    ├── Camera → POST /api/emotion → DeepFace (MTCNN) → emotion scores
    │
    └── Message → POST /api/chat →
            │
            ├─ 1. CrisisFilter (keyword safety check)
            ├─ 2. MobileNet (face emotion)
            ├─ 3. VADER (text sentiment)
            ├─ 4. Emotion Fusion (detect hidden distress)
            ├─ 5. ChromaDB RAG (retrieve coping strategies)
            ├─ 6. LangChain + Groq LLM (generate response)
            └─ 7. SQLite (log mood entry)
```

## Features

| Feature | Description |
|---|---|
| 🎥 Real-time Emotion Detection | MobileNet, confidence scoring |
| 🧠 LLM Brain | LangChain + Groq LLaMA 3 70B for empathetic responses |
| 📚 RAG | ChromaDB + MiniLM-L6-v2 embeddings for coping strategies |
| 🔍 Emotion Fusion | Detects "I'm fine" + sad face = hidden distress detection |
| 🚨 Crisis Filter | Pre-LLM keyword detection → emergency helplines |
| 💬 Session Memory | Per-session ChatMessageHistory with persistence |
| 📊 Mood Dashboard | Recharts 7-day area chart + emotion pie chart + user stats |
| 🎤 Voice Input | Web Speech API for hands-free interaction |
| 🌙 Dark/Light Mode | Glassmorphic premium design with theme persistence |
| 📋 Chat History Sidebar | Integrated session browser below video feed on left |
| 🔄 Session Management | Create, switch, and delete chat sessions |
| 👤 User Profile | Unified user avatar in navbar on both pages |
| 👤 User Avatar with Popup | Click avatar to see name & email in popup, hover for tooltip |
| �📱 Responsive Layout | Video feed on left (360px), chat on right, chat history below video |
| 🔐 Multi-user Support | Separate sessions per user, logout/login flow |
| ⚡ Auto-load Sessions | Most recent chat auto-opens on login |
| 💾 Message Persistence | All messages synced with backend SQLite database |


## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Tailwind, Framer Motion |
| **State** | Zustand (lightweight, Redux alternative) |
| **UI Framework** | Lucide React (icons), Recharts (charts) |
| **Animation** | Framer Motion (spring physics) |
| **Backend** | FastAPI, Python 3.9+ |
| **AI/ML** | MobileNet(emotion  detection), LangChain, Groq LLaMA, ChromaDB |
| **Database** | SQLite, ChromaDB (vector DB) |
| **Computer Vision** | MTCNN, OpenCV, ONNX |
| **NLP** | VADER (sentiment), MiniLM-L6-v2 (embeddings) |
| **Styling** | Custom CSS + Tailwind (glassmorphic design) |

## Project Structure

```
new-mental-health/
├── backend/
│   ├── main.py                 # FastAPI app entry
│   ├── config.py               # Settings & constants
│   ├── models/
│   │   ├── database.py         # SQLAlchemy ORM
│   │   └── __init__.py
│   ├── routers/
│   │   ├── auth.py             # Auth endpoints
│   │   ├── chat.py             # Chat & messages
│   │   ├── emotion.py          # Emotion detection
│   │   ├── history.py          # Mood history
│   │   ├── chat_history.py     # Session management
│   │   └── __init__.py
│   ├── services/
│   │   ├── auth_service.py     # JWT, password hashing
│   │   ├── llm_service.py      # LangChain + Groq
│   │   ├── emotion_service.py  # DeepFace integration
│   │   ├── rag_service.py      # ChromaDB retrieval
│   │   ├── crisis_filter.py    # Safety checks
│   │   ├── response_coordinator.py  # Message orchestration
│   │   └── __init__.py
│   ├── requirements.txt
│   ├── .env.example
│   └── chroma_db/               # Vector DB persistence
│
├── frontend/
│   ├── src/
│   │   ├── main.tsx            # Entry point
│   │   ├── App.tsx             # Router setup
│   │   ├── api/
│   │   │   └── client.ts       # API client
│   │   ├── components/
│   │   │   ├── CameraFeed.tsx
│   │   │   ├── ChatWindow.tsx
│   │   │   ├── EmotionBadge.tsx
│   │   │   ├── SafetyOverlay.tsx
│   │   │   └── ...
│   │   ├── hooks/
│   │   │   ├── useChat.ts
│   │   │   ├── useCamera.ts
│   │   │   └── useEmotionPoller.ts
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── ChatPage.tsx
│   │   │   └── DashboardPage.tsx
│   │   ├── store/
│   │   │   └── appStore.ts     # Zustand global state
│   │   ├── index.css           # Global styles
│   │   └── styles/
│   │       └── chat-sidebar.css
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
│
└── README.md
```

## Safety Note

This platform is **not a substitute for professional mental health care**. In a crisis, please contact a licensed mental health professional or your local emergency services.

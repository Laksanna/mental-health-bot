import { create } from 'zustand'
import { nanoid } from 'nanoid'

export interface EmotionData {
  dominantEmotion: string
  emotionScores: Record<string, number>
  faceBbox: { x: number; y: number; w: number; h: number }
  isDetecting: boolean
  isRetained?: boolean  // true if this is last detected emotion (camera off)
  confidence?: number    // 0-100 confidence in the prediction
  hasEverDetected?: boolean  // true if face has ever been detected
}

export interface Helpline {
  name: string
  number: string
  hours: string
  type: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  emotion?: string
  isHiddenDistress?: boolean
  isCrisis?: boolean
  incongruenceLevel?: string  // none, hidden_distress, masked_depression, congruent_crisis
  incongruenceType?: string   // Detailed type
}

export interface User {
  id: string
  email: string
  name: string
}

export interface ChatSession {
  id: number
  session_name: string
  created_at: string
  updated_at: string
  message_count: number
  last_message: string
}

interface AppState {
  // Theme
  theme: 'dark' | 'light'
  toggleTheme: () => void

  // Session (persisted in sessionStorage)
  sessionId: string

  // Emotion
  emotionData: EmotionData
  setEmotionData: (data: Partial<EmotionData>) => void
  lastDetectedEmotion: string  // Retained when camera is off
  setLastDetectedEmotion: (emotion: string) => void

  // Chat
  messages: Message[]
  isLoading: boolean
  addMessage: (msg: Message) => void
  setMessages: (msgs: Message[]) => void
  setLoading: (loading: boolean) => void
  clearMessages: () => void

  // Chat Sessions (backend-synced)
  currentSessionId: number | null
  setCurrentSessionId: (id: number | null) => void
  chatSessions: ChatSession[]
  setChatSessions: (sessions: ChatSession[]) => void

  // Sidebar
  isSidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void

  // Crisis overlay
  showCrisisOverlay: boolean
  crisisHelplines: Helpline[]
  setCrisisOverlay: (show: boolean, helplines?: Helpline[]) => void

  // Session History (fetched from backend)
  sessionHistory: any[]  // Array of mood entries with incongruence data
  setSessionHistory: (history: any[]) => void

  // Auth
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  setUser: (user: User | null, token?: string | null) => void
  logout: () => void

  // Camera
  isCameraActive: boolean
  setCameraActive: (active: boolean) => void
}

const stored = sessionStorage.getItem('serenity-session-id')
const initialSessionId = stored ?? nanoid()
if (!stored) sessionStorage.setItem('serenity-session-id', initialSessionId)

const storedTheme = localStorage.getItem('serenity-theme') as 'dark' | 'light' | null

// Load auth token and user from localStorage on app start
const loadAuthState = () => {
  const token = localStorage.getItem('access_token')
  const userStr = localStorage.getItem('user')
  
  if (token && userStr) {
    try {
      const user = JSON.parse(userStr)
      return { user, token }
    } catch (e) {
      // localStorage corrupted, clear it
      localStorage.removeItem('access_token')
      localStorage.removeItem('user')
      return { user: null, token: null }
    }
  }
  return { user: null, token: null }
}

const { user: initialUser, token: initialToken } = loadAuthState()

export const useAppStore = create<AppState>((set) => ({
  // Theme
  theme: storedTheme ?? 'dark',
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'dark' ? 'light' : 'dark'
      localStorage.setItem('serenity-theme', next)
      document.documentElement.setAttribute('data-theme', next)
      return { theme: next }
    }),

  // Session
  sessionId: initialSessionId,

  // Emotion
  emotionData: {
    dominantEmotion: 'neutral',
    emotionScores: {},
    faceBbox: { x: 0, y: 0, w: 0, h: 0 },
    isDetecting: false,
    isRetained: false,
    confidence: 0,
    hasEverDetected: false,
  },
  setEmotionData: (data) =>
    set((s) => ({ emotionData: { ...s.emotionData, ...data } })),
  lastDetectedEmotion: 'neutral',
  setLastDetectedEmotion: (emotion) => set({ lastDetectedEmotion: emotion }),

  // Chat
  messages: [],
  isLoading: false,
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setMessages: (msgs) => set({ messages: msgs }),
  setLoading: (loading) => set({ isLoading: loading }),
  clearMessages: () => set({ messages: [] }),

  // Chat Sessions
  currentSessionId: null,
  setCurrentSessionId: (id) => set({ currentSessionId: id }),
  chatSessions: [],
  setChatSessions: (sessions) => set({ chatSessions: sessions }),

  // Sidebar
  isSidebarOpen: true, // Start open on desktop
  setSidebarOpen: (open) => set({ isSidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ isSidebarOpen: !s.isSidebarOpen })),

  // Crisis
  showCrisisOverlay: false,
  crisisHelplines: [],
  setCrisisOverlay: (show, helplines = []) =>
    set({ showCrisisOverlay: show, crisisHelplines: helplines }),

  // Session History
  sessionHistory: [],
  setSessionHistory: (history) => set({ sessionHistory: history }),

  // Auth
  user: initialUser,
  accessToken: initialToken,
  isAuthenticated: initialUser !== null && initialToken !== null,
  setUser: (user, token = null) => {
    if (user && token) {
      localStorage.setItem('access_token', token)
      localStorage.setItem('user', JSON.stringify(user))
    } else if (!user) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('user')
    }
    set({ 
      user, 
      accessToken: token ?? (user ? localStorage.getItem('access_token') : null),
      isAuthenticated: user !== null 
    })
  },
  logout: () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('serenity-session-id')
    set({ 
      user: null, 
      accessToken: null,
      isAuthenticated: false, 
      sessionId: nanoid(), 
      messages: [],
      currentSessionId: null,
      chatSessions: [],
    })
  },

  // Camera
  isCameraActive: false,
  setCameraActive: (active) => set({ isCameraActive: active }),
}))

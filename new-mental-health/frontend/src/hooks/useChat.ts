import { useCallback, useEffect, useRef } from 'react'
import { nanoid } from 'nanoid'
import { apiClient } from '../api/client'
import { useAppStore, type Message } from '../store/appStore'

export function useChat(captureFrame?: () => string) {
  const { 
    messages, isLoading, sessionId, addMessage, setMessages, setLoading, setCrisisOverlay, 
    emotionData, lastDetectedEmotion, currentSessionId, setCurrentSessionId,
    user, chatSessions, setChatSessions, clearMessages
  } = useAppStore()

  const hasInitialized = useRef(false)
  const isCreatingSession = useRef(false)

  // Load session messages
  const loadSessionMessages = useCallback(async (chatSessionId: number) => {
    try {
      console.log('[useChat] Loading messages for session:', chatSessionId)
      const res = await apiClient.get(`/api/chat/sessions/${chatSessionId}/messages`)
      const backendMessages = (res.data.messages ?? []).map((m: any) => ({
        id: m.id?.toString() || nanoid(),
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: new Date(m.created_at),
        emotion: m.emotion,
        incongruenceLevel: m.incongruence_level,
        incongruenceType: m.incongruence_type,
      }))
      console.log('[useChat] Loaded messages:', backendMessages.length)
      setMessages(backendMessages)
    } catch (err) {
      console.error('[useChat] Failed to load session messages:', err)
      setMessages([])
    }
  }, [setMessages])

  // Create new session
  const createNewSession = useCallback(async () => {
    if (isCreatingSession.current) return
    isCreatingSession.current = true
    try {
      const res = await apiClient.post('/api/chat/sessions/create', {
        session_name: `Chat ${new Date().toLocaleDateString()}`,
      })
      const newSession = {
        id: res.data.session_id,
        session_name: res.data.session_name,
        created_at: res.data.created_at,
        updated_at: res.data.created_at,
        message_count: 0,
        last_message: '',
      }
      const currentSessions = useAppStore.getState().chatSessions
      setChatSessions([newSession, ...currentSessions])
      setCurrentSessionId(newSession.id)
      clearMessages()
    } catch (err) {
      console.error('[useChat] Failed to create chat session:', err)
    } finally {
      isCreatingSession.current = false
    }
  }, [setChatSessions, setCurrentSessionId, clearMessages])

  // On mount / user login: load chat sessions and auto-select or create one
  useEffect(() => {
    if (!user || hasInitialized.current) return
    hasInitialized.current = true

    const initChatSessions = async () => {
      try {
        console.log('[useChat] Initializing chat sessions for user:', user?.email)
        // Load existing sessions
        const res = await apiClient.get('/api/chat/sessions/list')
        const sessions = res.data.sessions ?? []
        console.log('[useChat] Loaded sessions:', sessions.length)
        setChatSessions(sessions)

        if (sessions.length > 0) {
          // Auto-select the most recent session
          const mostRecent = sessions[0]
          console.log('[useChat] Auto-selecting most recent session:', mostRecent.id, mostRecent.session_name)
          setCurrentSessionId(mostRecent.id)
          await loadSessionMessages(mostRecent.id)
        } else {
          console.log('[useChat] No existing sessions, creating new one')
          // Auto-create a first session for new users
          await createNewSession()
        }
      } catch (err) {
        console.error('[useChat] Failed to init chat sessions:', err)
      }
    }

    initChatSessions()
  }, [user, setChatSessions, setCurrentSessionId, createNewSession, loadSessionMessages])

  // Reset init flag on logout
  useEffect(() => {
    if (!user) {
      hasInitialized.current = false
    }
  }, [user])

  const switchSession = useCallback(async (chatSessionId: number) => {
    console.log('[useChat] Switching to session:', chatSessionId)
    setCurrentSessionId(chatSessionId)
    clearMessages()
    await loadSessionMessages(chatSessionId)
  }, [setCurrentSessionId, clearMessages, loadSessionMessages])

  const deleteSession = useCallback(async (chatSessionId: number) => {
    try {
      await apiClient.delete(`/api/chat/sessions/${chatSessionId}`)
      const currentSessions = useAppStore.getState().chatSessions
      const remaining = currentSessions.filter(s => s.id !== chatSessionId)
      setChatSessions(remaining)

      // If we deleted the active session, switch to another or create new
      const currentId = useAppStore.getState().currentSessionId
      if (currentId === chatSessionId) {
        if (remaining.length > 0) {
          setCurrentSessionId(remaining[0].id)
          clearMessages()
          await loadSessionMessages(remaining[0].id)
        } else {
          await createNewSession()
        }
      }
    } catch (err) {
      console.error('[useChat] Failed to delete session:', err)
    }
  }, [setChatSessions, clearMessages, loadSessionMessages, createNewSession, setCurrentSessionId])

  const refreshSessions = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/chat/sessions/list')
      setChatSessions(res.data.sessions ?? [])
    } catch (err) {
      console.error('[useChat] Failed to refresh sessions:', err)
    }
  }, [setChatSessions])

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return

      // Ensure we have a session
      let activeSessionId = useAppStore.getState().currentSessionId
      if (!activeSessionId && user) {
        await createNewSession()
        activeSessionId = useAppStore.getState().currentSessionId
      }

      // Optimistically add user message
      const userMsg: Message = {
        id: nanoid(),
        role: 'user',
        content: text.trim(),
        timestamp: new Date(),
      }
      addMessage(userMsg)

      setLoading(true)

      try {
        const frame = captureFrame ? captureFrame() : ''

        const { data } = await apiClient.post('/api/chat', {
          message: text.trim(),
          frame_base64: frame,
          session_id: sessionId,
          chat_session_id: activeSessionId,
          // Include emotion context
          current_emotion: emotionData.dominantEmotion,
          last_detected_emotion: lastDetectedEmotion,
          is_currently_detecting: emotionData.isDetecting,
          emotion_retained: emotionData.isRetained ?? false,
          confidence: emotionData.confidence ?? 0,
        })

        if (data.is_crisis) {
          setCrisisOverlay(true, data.helplines ?? [])
        }

        const assistantMsg: Message = {
          id: nanoid(),
          role: 'assistant',
          content: data.reply,
          timestamp: new Date(),
          emotion: data.dominant_emotion,
          isHiddenDistress: data.hidden_distress,
          isCrisis: data.is_crisis,
          incongruenceLevel: data.incongruence_level,
          incongruenceType: data.incongruence_type,
        }
        addMessage(assistantMsg)

        // Auto-rename session based on first user message
        const currentMessages = useAppStore.getState().messages
        if (activeSessionId && currentMessages.length <= 2) {
          try {
            const shortName = text.trim().substring(0, 40) + (text.trim().length > 40 ? '…' : '')
            await apiClient.put(`/api/chat/sessions/${activeSessionId}/rename`, {
              session_name: shortName,
            })
            await refreshSessions()
          } catch (err) {
            console.warn('[useChat] Failed to rename session:', err)
          }
        } else {
          // Just refresh to update message counts
          refreshSessions()
        }
      } catch {
        addMessage({
          id: nanoid(),
          role: 'assistant',
          content:
            "I'm having trouble connecting right now. Please check that the backend is running and try again.",
          timestamp: new Date(),
        })
      } finally {
        setLoading(false)
      }
    },
    [isLoading, sessionId, addMessage, setLoading, setCrisisOverlay, captureFrame, emotionData, lastDetectedEmotion, user]
  )

  return { messages, isLoading, sendMessage, createNewSession, switchSession, deleteSession, loadSessionMessages }
}

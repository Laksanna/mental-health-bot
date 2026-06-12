import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { BarChart3, Brain, LogOut, Plus, MessageCircle, Clock, Trash2, Sparkles } from 'lucide-react'
import { useAppStore, type ChatSession } from '../store/appStore'
import { useCamera } from '../hooks/useCamera'
import { useEmotionPoller } from '../hooks/useEmotionPoller'
import { useChat } from '../hooks/useChat'
import CameraFeed from '../components/CameraFeed'
import ChatWindow from '../components/ChatWindow'
import EmotionBadge from '../components/EmotionBadge'
import SafetyOverlay from '../components/SafetyOverlay'
import ThemeToggle from '../components/ThemeToggle'

function formatRelativeTime(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

function groupSessionsByDate(sessions: ChatSession[]) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const lastWeek = new Date(today)
  lastWeek.setDate(lastWeek.getDate() - 7)

  const groups: { label: string; sessions: ChatSession[] }[] = [
    { label: 'Today', sessions: [] },
    { label: 'Yesterday', sessions: [] },
    { label: 'Last 7 days', sessions: [] },
    { label: 'Older', sessions: [] },
  ]

  for (const s of sessions) {
    const date = new Date(s.updated_at || s.created_at)
    if (date >= today) groups[0].sessions.push(s)
    else if (date >= yesterday) groups[1].sessions.push(s)
    else if (date >= lastWeek) groups[2].sessions.push(s)
    else groups[3].sessions.push(s)
  }

  return groups.filter(g => g.sessions.length > 0)
}

export default function ChatPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout, isAuthenticated, currentSessionId, chatSessions } = useAppStore()
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [showProfilePopup, setShowProfilePopup] = useState(false)

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    navigate('/login')
    return null
  }

  const { videoRef, captureCanvasRef, isActive, error, startCamera, stopCamera, captureFrame } =
    useCamera()

  useEmotionPoller(captureFrame, isActive)

  const { messages, isLoading, sendMessage, createNewSession, switchSession, deleteSession } = useChat(captureFrame)

  // Log when session/messages are loaded on login
  useEffect(() => {
    console.log('[ChatPage] Current session ID:', currentSessionId)
    console.log('[ChatPage] Messages count:', messages.length)
    console.log('[ChatPage] Chat sessions count:', chatSessions.length)
  }, [currentSessionId, messages.length, chatSessions.length])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleDelete = async (sessionId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeletingId(sessionId)
    await deleteSession(sessionId)
    setDeletingId(null)
  }

  const groupedSessions = groupSessionsByDate(chatSessions)

  return (
    <div className="app-container chat-app-layout-single">
      {/* Main content area */}
      <div className="chat-main-area-single">
        {/* Header */}
        <header className="app-header">
          <Link to="/chat" className="header-logo">
            <Brain size={22} className="logo-icon" />
            <span className="logo-text">Serenity</span>
          </Link>

          <nav className="header-nav">
            <Link
              to="/dashboard"
              id="dashboard-nav-link"
              className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
            >
              <BarChart3 size={14} />
              Dashboard
            </Link>
            
            <button
              onClick={handleLogout}
              className="nav-link"
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <LogOut size={14} />
              Logout
            </button>
            
            {/* User Profile Avatar with Popup */}
            {user && (
              <div className="user-avatar-container">
                <div 
                  className="user-avatar-nav" 
                  title={user.name}
                  onClick={() => setShowProfilePopup(!showProfilePopup)}
                >
                  <span className="avatar-initial">{user.name?.charAt(0).toUpperCase()}</span>
                  <span className="avatar-tooltip">{user.name}</span>
                </div>
                
                {/* Profile Popup */}
                {showProfilePopup && (
                  <motion.div
                    className="profile-popup"
                    initial={{ opacity: 0, scale: 0.95, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="popup-header">
                      <div className="popup-avatar">
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                    </div>
                    <div className="popup-content">
                      <p className="popup-label">Name</p>
                      <p className="popup-value">{user.name}</p>
                      <p className="popup-label">Email</p>
                      <p className="popup-value">{user.email}</p>
                    </div>
                  </motion.div>
                )}
              </div>
            )}
            
            <ThemeToggle />
          </nav>
        </header>

        {/* Main split view - Video feed on left (top), Chat history on left (bottom), Chat on right */}
        <main className="main-layout">
          {/* Left column — Camera + Chat History Sidebar stacked vertically */}
          <aside className="left-column">
            {/* Video Feed Section */}
            <div className="video-section">
              <CameraFeed
                videoRef={videoRef}
                captureCanvasRef={captureCanvasRef}
                isActive={isActive}
                error={error}
                startCamera={startCamera}
                stopCamera={stopCamera}
              />
              <EmotionBadge />
            </div>

            {/* Chat History Sidebar Section */}
            <div className="chat-history-sidebar">
              {/* Header */}
              <div className="history-header">
                <div className="history-brand">
                  <Sparkles size={14} className="history-brand-icon" />
                  <span className="history-title">Chat History</span>
                </div>
                <motion.button
                  className="new-chat-btn-compact"
                  onClick={createNewSession}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  title="New Chat"
                >
                  <Plus size={14} />
                </motion.button>
              </div>

              {/* Sessions list */}
              <div className="sessions-list-compact">
                {chatSessions.length === 0 ? (
                  <div className="empty-state-compact">
                    <MessageCircle size={20} style={{ opacity: 0.3 }} />
                    <p>No conversations</p>
                  </div>
                ) : (
                  groupedSessions.map((group) => (
                    <div key={group.label} className="session-group-compact">
                      <div className="session-group-label">{group.label}</div>
                      <AnimatePresence>
                        {group.sessions.map((session) => (
                          <motion.div
                            key={session.id}
                            className={`session-item-compact ${currentSessionId === session.id ? 'active' : ''}`}
                            onClick={() => switchSession(session.id)}
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16, height: 0, marginBottom: 0 }}
                            layout
                          >
                            <div className="session-icon-compact">
                              <MessageCircle size={12} />
                            </div>
                            <div className="session-content-compact">
                              <div className="session-name-compact">{session.session_name}</div>
                              <div className="session-meta-compact">
                                <Clock size={9} />
                                <span>{formatRelativeTime(session.updated_at || session.created_at)}</span>
                              </div>
                            </div>
                            <motion.button
                              className="delete-btn-compact"
                              onClick={(e) => handleDelete(session.id, e)}
                              whileHover={{ scale: 1.15 }}
                              whileTap={{ scale: 0.9 }}
                              disabled={deletingId === session.id}
                            >
                              <Trash2 size={12} />
                            </motion.button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>

          {/* Right column — Chat Window */}
          <section className="chat-section">
            <ChatWindow messages={messages} isLoading={isLoading} onSend={sendMessage} />
          </section>
        </main>

        {/* Always-visible safety button + crisis modal */}
        <SafetyOverlay />
      </div>
    </div>
  )
}

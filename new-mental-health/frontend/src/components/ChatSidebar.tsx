import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, PanelLeftClose, PanelLeftOpen, Trash2, MessageCircle, Clock, Sparkles } from 'lucide-react'
import { useAppStore, type ChatSession } from '../store/appStore'
import '../styles/chat-sidebar.css'

interface Props {
  onNewChat: () => void
  onSelectSession: (sessionId: number) => void
  onDeleteSession: (sessionId: number) => void
}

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

export default function ChatSidebar({ onNewChat, onSelectSession, onDeleteSession }: Props) {
  const { user, currentSessionId, chatSessions, isSidebarOpen, toggleSidebar } = useAppStore()
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const handleDelete = async (sessionId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeletingId(sessionId)
    await onDeleteSession(sessionId)
    setDeletingId(null)
  }

  if (!user) return null

  const groupedSessions = groupSessionsByDate(chatSessions)

  return (
    <>
      {/* Collapse/expand toggle — always visible */}
      <motion.button
        className="sidebar-collapse-btn"
        onClick={toggleSidebar}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        title={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
      >
        {isSidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </motion.button>

      {/* Sidebar panel */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside
            className="chat-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="sidebar-inner">
              {/* Header */}
              <div className="sidebar-header">
                <div className="sidebar-brand">
                  <Sparkles size={16} className="sidebar-brand-icon" />
                  <span className="sidebar-title">Chats</span>
                </div>
                <motion.button
                  className="new-chat-btn"
                  onClick={onNewChat}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <Plus size={16} />
                  New Chat
                </motion.button>
              </div>

              {/* Sessions list grouped by date */}
              <div className="sessions-list">
                {chatSessions.length === 0 ? (
                  <div className="empty-state">
                    <MessageCircle size={28} style={{ opacity: 0.3 }} />
                    <p>No conversations yet</p>
                    <p className="empty-hint">Start a new chat to begin</p>
                  </div>
                ) : (
                  groupedSessions.map((group) => (
                    <div key={group.label} className="session-group">
                      <div className="session-group-label">{group.label}</div>
                      <AnimatePresence>
                        {group.sessions.map((session) => (
                          <motion.div
                            key={session.id}
                            className={`session-item ${currentSessionId === session.id ? 'active' : ''}`}
                            onClick={() => onSelectSession(session.id)}
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16, height: 0, marginBottom: 0 }}
                            layout
                          >
                            <div className="session-icon">
                              <MessageCircle size={14} />
                            </div>
                            <div className="session-content">
                              <div className="session-name">{session.session_name}</div>
                              <div className="session-meta">
                                <Clock size={10} />
                                <span>{formatRelativeTime(session.updated_at || session.created_at)}</span>
                                {session.message_count > 0 && (
                                  <span className="session-count">{session.message_count} msgs</span>
                                )}
                              </div>
                            </div>
                            <motion.button
                              className="delete-btn"
                              onClick={(e) => handleDelete(session.id, e)}
                              whileHover={{ scale: 1.15 }}
                              whileTap={{ scale: 0.9 }}
                              disabled={deletingId === session.id}
                            >
                              <Trash2 size={13} />
                            </motion.button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ))
                )}
              </div>

              {/* User info at bottom */}
              <div className="sidebar-footer">
                <div className="sidebar-user-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="sidebar-user-info">
                  <span className="sidebar-user-name">{user.name}</span>
                  <span className="sidebar-user-email">{user.email}</span>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}

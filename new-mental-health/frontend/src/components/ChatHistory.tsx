import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/appStore'
import { MessageSquare, Clock } from 'lucide-react'

export default function ChatHistory() {
  const { messages } = useAppStore()
  
  // Get last 5 messages (excluding system messages maybe)
  const recentMessages = messages.slice(-5)

  if (recentMessages.length === 0) {
    return (
      <motion.div
        className="chat-history-card glass-card"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="chat-history-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={16} color="var(--color-indigo)" />
            <span className="chat-history-title">Session Chat</span>
          </div>
        </div>
        <div className="chat-history-empty">
          <MessageSquare size={32} color="var(--text-muted)" opacity={0.5} />
          <p>Start a conversation to see your chat history</p>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      className="chat-history-card glass-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="chat-history-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={16} color="var(--color-indigo)" />
          <span className="chat-history-title">Session Chat</span>
        </div>
        <span className="chat-history-count">{messages.length} msgs</span>
      </div>

      <AnimatePresence mode="wait">
        <div className="chat-history-list">
          {recentMessages.map((msg, idx) => (
            <motion.div
              key={msg.id}
              className={`chat-history-item chat-history-${msg.role}`}
              initial={{ opacity: 0, x: msg.role === 'user' ? 12 : -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: msg.role === 'user' ? 12 : -12 }}
              transition={{ duration: 0.2, delay: idx * 0.05 }}
            >
              <div className="chat-history-bubble">
                <p className="chat-history-text">{msg.content.substring(0, 60)}...</p>
                <div className="chat-history-meta">
                  <Clock size={12} />
                  <span>{msg.timestamp.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</span>
                  {msg.emotion && <span className="chat-history-emotion">({msg.emotion})</span>}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </AnimatePresence>
    </motion.div>
  )
}

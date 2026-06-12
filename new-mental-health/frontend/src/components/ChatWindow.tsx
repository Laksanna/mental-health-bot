import { useRef, useEffect, useState, KeyboardEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Bot, User, AlertTriangle, Sparkles } from 'lucide-react'
import type { Message } from '../store/appStore'
import VoiceInput from './VoiceInput'

interface Props {
  messages: Message[]
  isLoading: boolean
  onSend: (text: string) => void
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(date)
}

export default function ChatWindow({ messages, isLoading, onSend }: Props) {
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const handleSend = () => {
    if (input.trim()) {
      onSend(input.trim())
      setInput('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
    }
  }

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }


  return (
    <div className="chat-window">
      {/* Messages */}
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Sparkles size={40} color="var(--color-indigo)" />
            </motion.div>
            <h3>Hello, I'm Serenity</h3>
            <p>
              I'm here to listen and support you. Enable your camera for emotion-aware
              responses, or just type how you're feeling today.
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                className={`msg-row ${msg.role}`}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.28 }}
              >
                <div className={`msg-avatar ${msg.role === 'user' ? 'user-avatar' : 'ai-avatar'}`}>
                  {msg.role === 'user' ? <User size={14} /> : <Bot size={14} />}
                </div>
                <div className="msg-content">
                  {/* Hidden distress warning */}
                  {msg.isHiddenDistress && (
                    <motion.div
                      className="hidden-distress-tag"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <AlertTriangle size={11} />
                      Hidden distress detected — gentle follow-up
                    </motion.div>
                  )}
                  <div
                    className={`msg-bubble ${
                      msg.role === 'user'
                        ? 'user-bubble'
                        : msg.isCrisis
                        ? 'crisis-bubble'
                        : 'ai-bubble'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <div className="msg-meta">
                    <span>{formatTime(msg.timestamp)}</span>
                    {msg.emotion && msg.role === 'assistant' && (
                      <span style={{ opacity: 0.7 }}>· detected {msg.emotion}</span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {/* Typing indicator */}
        <AnimatePresence>
          {isLoading && (
            <motion.div
              className="msg-row assistant"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <div className="msg-avatar ai-avatar">
                <Bot size={14} />
              </div>
              <div className="typing-indicator">
                <div className="typing-dot" />
                <div className="typing-dot" />
                <div className="typing-dot" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="chat-input-area">
        <div className="chat-input-row">
          <textarea
            ref={textareaRef}
            id="chat-text-input"
            className="chat-input"
            placeholder="Share how you're feeling…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            onInput={(e: React.FormEvent<HTMLTextAreaElement>) => {
            const el = e.currentTarget
            el.style.height = 'auto'
            el.style.height = `${Math.min(el.scrollHeight, 120)}px`
          }}
            rows={1}
            disabled={isLoading}
          />
          <VoiceInput
            onTranscript={(t: string) => setInput((prev: string) => prev + (prev ? ' ' : '') + t)}
            disabled={isLoading}
          />
          <motion.button
            id="chat-send-btn"
            className="btn btn-primary"
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            whileTap={{ scale: 0.94 }}
            style={{ height: 40, padding: '0 16px', borderRadius: 'var(--radius-md)' }}
          >
            <Send size={15} />
          </motion.button>
        </div>
        <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Serenity is not a substitute for professional mental health care.
        </p>
      </div>
    </div>
  )
}

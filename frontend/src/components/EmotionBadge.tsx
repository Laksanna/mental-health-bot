import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/appStore'

const EMOTION_CONFIG: Record<string, { color: string; emoji: string; caption: string }> = {
  happy:    { color: '#fbbf24', emoji: '😊', caption: 'Feeling joyful' },
  sad:      { color: '#60a5fa', emoji: '😢', caption: 'Feeling down' },
  angry:    { color: '#f87171', emoji: '😠', caption: 'Feeling frustrated' },
  fear:     { color: '#c084fc', emoji: '😨', caption: 'Feeling anxious' },
  surprise: { color: '#34d399', emoji: '😮', caption: 'Feeling surprised' },
  disgust:  { color: '#a3e635', emoji: '🤢', caption: 'Feeling uncomfortable' },
  neutral:  { color: '#94a3b8', emoji: '😐', caption: 'Feeling composed' },
}

export default function EmotionBadge() {
  const { emotionData } = useAppStore()
  const emotion = emotionData.dominantEmotion.toLowerCase()
  const cfg = EMOTION_CONFIG[emotion] ?? EMOTION_CONFIG.neutral
  
  // Determine status indicator
  const isRetained = emotionData.isRetained ?? false
  const isDetecting = emotionData.isDetecting ?? false
  const hasEverDetected = emotionData.hasEverDetected ?? false
  const confidence = emotionData.confidence ?? 0
  
  // Status badge text
  let statusText = ''
  let statusColor = '#9ca3af'
  
  if (isDetecting) {
    statusText = '📹 Live'
    statusColor = '#22c55e'  // Green for live detection
  } else if (isRetained && hasEverDetected) {
    statusText = '🎬 Retained'
    statusColor = '#eab308'  // Yellow for retained emotion
  } else if (!hasEverDetected) {
    statusText = '🎥 Enable camera'
    statusColor = '#9ca3af'  // Gray for no detection yet
  } else {
    statusText = '—'
    statusColor = '#9ca3af'
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={emotion}
        className="emotion-badge glass-card"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.25 }}
        style={{ borderColor: `${cfg.color}30` }}
      >
        <motion.div
          className="emotion-badge-dot"
          animate={{ scale: [1, 1.4, 1], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{ background: cfg.color, boxShadow: `0 0 8px ${cfg.color}` }}
        />
        <span className="emotion-badge-emoji">{cfg.emoji}</span>
        <div className="emotion-badge-label">
          <div className="emotion-badge-name" style={{ color: cfg.color }}>
            {emotion.charAt(0).toUpperCase() + emotion.slice(1)}
          </div>
          <div className="emotion-badge-caption">{cfg.caption}</div>
          {/* Status indicator: Live vs Retained */}
          <div 
            className="emotion-badge-status"
            style={{ 
              fontSize: '0.75rem', 
              marginTop: '0.25rem',
              color: statusColor,
              fontWeight: '500',
            }}
          >
            {statusText}
            {isDetecting && confidence > 0 && ` (${Math.round(confidence)}%)`}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

import { motion } from 'framer-motion'
import { useAppStore } from '../store/appStore'

const EMOTION_COLORS: Record<string, string> = {
  happy:    '#fbbf24',
  sad:      '#60a5fa',
  angry:    '#f87171',
  fear:     '#c084fc',
  surprise: '#34d399',
  disgust:  '#a3e635',
  neutral:  '#94a3b8',
}

const EMOTION_ORDER = ['happy', 'sad', 'fear', 'angry', 'surprise', 'disgust', 'neutral']

export default function MoodMeter() {
  const { emotionData } = useAppStore()
  const scores = emotionData.emotionScores

  if (!scores || Object.keys(scores).length === 0) {
    return (
      <div className="glass-card mood-meter">
        <p className="mood-meter-title">Mood Meter</p>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', padding: '12px 0' }}>
          Enable camera to see live emotion analysis
        </p>
      </div>
    )
  }

  const sortedEmotions = EMOTION_ORDER.filter((e) => e in scores)

  return (
    <div className="glass-card mood-meter">
      <p className="mood-meter-title">Mood Meter</p>
      {sortedEmotions.map((emotion) => {
        const value = Math.round(scores[emotion] ?? 0)
        const color = EMOTION_COLORS[emotion] ?? '#94a3b8'
        return (
          <div key={emotion} className="mood-bar-row">
            <span className="mood-bar-label">{emotion}</span>
            <div className="mood-bar-track">
              <motion.div
                className="mood-bar-fill"
                initial={{ width: 0 }}
                animate={{ width: `${value}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                style={{ background: color, boxShadow: value > 50 ? `0 0 8px ${color}80` : 'none' }}
              />
            </div>
            <span className="mood-bar-value">{value}%</span>
          </div>
        )
      })}
    </div>
  )
}

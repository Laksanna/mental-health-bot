import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, CameraOff } from 'lucide-react'
import { useAppStore } from '../store/appStore'

const EMOTION_COLORS: Record<string, string> = {
  happy: '#fbbf24',
  sad: '#60a5fa',
  angry: '#f87171',
  fear: '#c084fc',
  surprise: '#34d399',
  disgust: '#a3e635',
  neutral: '#94a3b8',
}

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>
  captureCanvasRef: React.RefObject<HTMLCanvasElement>
  isActive: boolean
  error: string | null
  startCamera: () => void
  stopCamera: () => void
}

export default function CameraFeed({
  videoRef,
  captureCanvasRef,
  isActive,
  error,
  startCamera,
  stopCamera,
}: Props) {
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const { emotionData } = useAppStore()

  // Draw the bounding box on the visible canvas overlay
  useEffect(() => {
    const canvas = overlayRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const { x, y, w, h } = emotionData.faceBbox
    if (!w || !h || !isActive) return

    const color = EMOTION_COLORS[emotionData.dominantEmotion] || '#6366f1'

    // Corner-bracket style bounding box
    const seg = Math.min(w, h) * 0.22
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.shadowColor = color
    ctx.shadowBlur = 12

    const draw = (sx: number, sy: number, ex: number, ey: number) => {
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.stroke()
    }

    // Top-left
    draw(x, y + seg, x, y); draw(x, y, x + seg, y)
    // Top-right
    draw(x + w - seg, y, x + w, y); draw(x + w, y, x + w, y + seg)
    // Bottom-left
    draw(x, y + h - seg, x, y + h); draw(x, y + h, x + seg, y + h)
    // Bottom-right
    draw(x + w - seg, y + h, x + w, y + h); draw(x + w, y + h, x + w, y + h - seg)

    // Label
    ctx.shadowBlur = 0
    ctx.fillStyle = color
    ctx.font = 'bold 13px Inter, sans-serif'
    ctx.fillText(emotionData.dominantEmotion.toUpperCase(), x + 2, y > 18 ? y - 7 : y + h + 18)
  }, [emotionData, isActive])

  const emotionColor = EMOTION_COLORS[emotionData.dominantEmotion] || '#6366f1'

  return (
    <motion.div
      className="glass-card camera-container"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="camera-header">
        <span className="camera-title">Live Feed</span>
        <motion.button
          id="camera-toggle-btn"
          className="btn btn-ghost btn-icon"
          onClick={isActive ? stopCamera : startCamera}
          whileTap={{ scale: 0.88 }}
          title={isActive ? 'Stop camera' : 'Start camera'}
        >
          {isActive ? <CameraOff size={15} /> : <Camera size={15} />}
        </motion.button>
      </div>

      <div className="camera-viewport">
        <AnimatePresence>
          {isActive ? (
            <motion.div
              key="stream"
              style={{ position: 'absolute', inset: 0 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <video ref={videoRef} autoPlay muted playsInline className="camera-video" />
              <canvas
                ref={overlayRef}
                className="camera-overlay"
                width={640}
                height={480}
              />
            </motion.div>
          ) : (
            <motion.div
              key="placeholder"
              className="camera-placeholder"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {error ? (
                <div className="camera-error" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <CameraOff size={36} color="#ef4444" />
                  <p>{error}</p>
                </div>
              ) : (
                <>
                  <div style={{ padding: '16px', borderRadius: '50%', background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)' }}>
                    <Camera size={36} color="var(--color-indigo)" />
                  </div>
                  <p>Enable camera for real-time emotion detection</p>
                  <motion.button
                    className="btn btn-primary"
                    onClick={startCamera}
                    whileTap={{ scale: 0.96 }}
                    style={{ marginTop: 4 }}
                  >
                    <Camera size={14} /> Enable Camera
                  </motion.button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated border glow based on current emotion */}
        {isActive && (
          <motion.div
            style={{
              position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none',
            }}
            animate={{
              boxShadow: [
                `inset 0 0 0 2px ${emotionColor}40`,
                `inset 0 0 0 2px ${emotionColor}80`,
                `inset 0 0 0 2px ${emotionColor}40`,
              ],
            }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>

      {/* Hidden canvas used by the capture hook */}
      <canvas ref={captureCanvasRef} style={{ display: 'none' }} />
    </motion.div>
  )
}

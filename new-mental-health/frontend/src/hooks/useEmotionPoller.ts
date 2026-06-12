import { useEffect, useRef } from 'react'
import { apiClient } from '../api/client'
import { useAppStore } from '../store/appStore'

const POLL_INTERVAL_MS = 2000

export function useEmotionPoller(captureFrame: () => string, isActive: boolean) {
  const setEmotionData = useAppStore((s) => s.setEmotionData)
  const setLastDetectedEmotion = useAppStore((s) => s.setLastDetectedEmotion)
  const emotionData = useAppStore((s) => s.emotionData)
  
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastEmotionRef = useRef(emotionData.dominantEmotion)

  // Handle camera state changes (ON/OFF)
  useEffect(() => {
    if (!isActive) {
      // Camera is OFF - retain the last emotion only if we've ever detected one
      if (lastEmotionRef.current && lastEmotionRef.current !== 'neutral' && emotionData.hasEverDetected) {
        setLastDetectedEmotion(lastEmotionRef.current)
        setEmotionData({
          isDetecting: false,
          isRetained: true,
        })
      } else {
        // Never detected or neutral - don't mark as retained
        setEmotionData({
          isDetecting: false,
          isRetained: false,
        })
      }
      // Stop polling
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isActive, emotionData.hasEverDetected, setEmotionData, setLastDetectedEmotion]) // Only depend on isActive

  // Update the ref whenever emotion changes (while camera is active)
  useEffect(() => {
    if (isActive && emotionData.dominantEmotion) {
      lastEmotionRef.current = emotionData.dominantEmotion
    }
  }, [emotionData.dominantEmotion, isActive])

  // Handle polling
  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    if (!isActive) {
      return
    }

    const poll = async () => {
      const frame = captureFrame()
      if (!frame) return
      try {
        const { data } = await apiClient.post('/api/emotion', { frame_base64: frame })
        const newEmotion = data.dominant_emotion ?? 'neutral'
        const bbox = data.face_bbox ?? { x: 0, y: 0, w: 0, h: 0 }
        const confidence = data.confidence ?? 0

        // Check if a face was actually detected
        // If bbox is all zeros or very small, no face was found - keep retained emotion
        const faceDetected = bbox.w > 50 && bbox.h > 50

        if (!faceDetected) {
          // No face detected - don't update emotion, keep the retained one
          setEmotionData({
            isDetecting: false,
            isRetained: true,  // Emotion remains from before
          })
          return
        }

        // Face detected - update emotion normally
        lastEmotionRef.current = newEmotion

        setEmotionData({
          dominantEmotion: newEmotion,
          emotionScores: data.emotion_scores ?? {},
          faceBbox: bbox,
          confidence: confidence,
          isDetecting: true,
          isRetained: false,
          hasEverDetected: true,  // Mark that we've successfully detected a face
        })
      } catch {
        /* silent fail — don't spam errors on network hiccups */
      }
    }

    // First poll immediately, then repeat
    poll()
    timerRef.current = setInterval(poll, POLL_INTERVAL_MS)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isActive, captureFrame, setEmotionData])
}

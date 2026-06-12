import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/appStore'

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const captureCanvasRef = useRef<HTMLCanvasElement>(null)
  const [isActive, setIsActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const { setCameraActive } = useAppStore()

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      })
      streamRef.current = stream
      // Set isActive FIRST so React renders the <video> element into the DOM.
      // The useEffect below will then attach the stream once videoRef is available.
      setIsActive(true)
      setError(null)
      setCameraActive(true)
    } catch {
      setError('Camera access denied. Please allow camera permissions.')
      setIsActive(false)
      setCameraActive(false)
    }
  }, [setCameraActive])

  // Once isActive flips to true the <video> element is mounted.
  // We poll every 50 ms (up to 1 s) until videoRef is available in the DOM,
  // then attach the stream. This covers any AnimatePresence or React batching delay.
  useEffect(() => {
    if (!isActive) return
    const stream = streamRef.current
    if (!stream) return

    let tries = 0
    const attach = () => {
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        video.play().catch(() => {
          // Autoplay may be blocked — video will still play once user interacts
        })
        return
      }
      if (++tries < 20) {
        setTimeout(attach, 50) // retry in 50 ms
      }
    }
    attach()
  }, [isActive])

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t: MediaStreamTrack) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setIsActive(false)
    setCameraActive(false)
  }, [setCameraActive])

  const captureFrame = useCallback((): string => {
    const video = videoRef.current
    const canvas = captureCanvasRef.current
    if (!video || !canvas || !isActive || video.readyState < 2) return ''

    const w = video.videoWidth || 640
    const h = video.videoHeight || 480
    canvas.width = w
    canvas.height = h

    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    ctx.drawImage(video, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.7)
  }, [isActive])

  return { videoRef, captureCanvasRef, isActive, error, startCamera, stopCamera, captureFrame }
}

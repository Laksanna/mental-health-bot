import { useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Mic, MicOff } from 'lucide-react'

interface Props {
  onTranscript: (text: string) => void
  disabled?: boolean
}

// Extend the Window interface for browser speech recognition
interface ISpeechRecognition extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onresult: ((event: ISpeechRecognitionEvent) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}

interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}
interface SpeechRecognitionResult {
  readonly length: number
  [index: number]: SpeechRecognitionAlternative
}
interface SpeechRecognitionResultList {
  readonly length: number
  [index: number]: SpeechRecognitionResult
}
interface ISpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList
}

declare global {
  interface Window {
    SpeechRecognition: new () => ISpeechRecognition
    webkitSpeechRecognition: new () => ISpeechRecognition
  }
}

export default function VoiceInput({ onTranscript, disabled }: Props) {
  const [isRecording, setIsRecording] = useState(false)
  const [isSupported] = useState(
    () => typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  )
  const recognitionRef = useRef<ISpeechRecognition | null>(null)

  const startRecording = useCallback(() => {
    if (!isSupported) {
      alert('Speech recognition is not supported in your browser. Please use Chrome.')
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onresult = (event: ISpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript
      onTranscript(transcript)
    }

    recognition.onend = () => setIsRecording(false)
    recognition.onerror = () => setIsRecording(false)

    recognition.start()
    recognitionRef.current = recognition
    setIsRecording(true)
  }, [isSupported, onTranscript])

  const stopRecording = useCallback(() => {
    recognitionRef.current?.stop()
    setIsRecording(false)
  }, [])

  if (!isSupported) return null

  return (
    <motion.button
      id="voice-input-btn"
      className={`voice-btn ${isRecording ? 'recording' : ''}`}
      onClick={isRecording ? stopRecording : startRecording}
      disabled={disabled}
      whileTap={{ scale: 0.9 }}
      title={isRecording ? 'Stop recording' : 'Speak your thoughts'}
    >
      {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
    </motion.button>
  )
}

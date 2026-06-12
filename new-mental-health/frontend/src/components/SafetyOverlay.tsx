import { motion, AnimatePresence } from 'framer-motion'
import { Heart, Phone, X, AlertCircle } from 'lucide-react'
import { useAppStore } from '../store/appStore'

export default function SafetyOverlay() {
  const { showCrisisOverlay, crisisHelplines, setCrisisOverlay } = useAppStore()

  const defaultHelplines = [
    { name: 'iCall (India)', number: '9152987821', hours: 'Mon–Sat, 8 AM–10 PM', type: 'Call/WhatsApp' },
    { name: 'Vandrevala Foundation', number: '1860-2662-345', hours: '24 / 7', type: 'Call' },
    { name: 'NIMHANS Helpline', number: '080-46110007', hours: '24 / 7', type: 'Call' },
    { name: 'Snehi', number: '044-24640050', hours: 'Mon–Sat, 8 AM–10 PM', type: 'Call' },
  ]

  const helplines = crisisHelplines.length > 0 ? crisisHelplines : defaultHelplines

  return (
    <>
      {/* Always-visible panic button */}
      <motion.button
        id="panic-btn"
        className="panic-btn"
        onClick={() => setCrisisOverlay(true)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        animate={{ boxShadow: ['0 4px 20px rgba(239,68,68,0.45)', '0 4px 28px rgba(239,68,68,0.7)', '0 4px 20px rgba(239,68,68,0.45)'] }}
        transition={{ boxShadow: { duration: 2.5, repeat: Infinity } }}
      >
        <Heart size={14} fill="white" />
        Need Help Now?
      </motion.button>

      {/* Crisis modal */}
      <AnimatePresence>
        {showCrisisOverlay && (
          <motion.div
            className="crisis-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e: React.MouseEvent<HTMLDivElement>) => { if (e.target === e.currentTarget) setCrisisOverlay(false) }}
          >
            <motion.div
              className="crisis-modal"
              initial={{ scale: 0.88, opacity: 0, y: 24 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              <div className="crisis-modal-header">
                <div className="crisis-icon">
                  <AlertCircle size={24} />
                </div>
                <div>
                  <h2>You Are Not Alone 💙</h2>
                  <p>
                    What you're feeling is real. Trained counsellors are available right now — 
                    confidentially and free of charge.
                  </p>
                </div>
                <motion.button
                  onClick={() => setCrisisOverlay(false)}
                  className="btn btn-ghost btn-icon"
                  whileTap={{ scale: 0.9 }}
                  style={{ marginLeft: 'auto', flexShrink: 0 }}
                >
                  <X size={16} />
                </motion.button>
              </div>

              <div className="helpline-grid">
                {helplines.map((hl: typeof helplines[number], i: number) => (
                  <motion.div
                    key={i}
                    className="helpline-card"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                  >
                    <div>
                      <div className="helpline-name">{hl.name}</div>
                      <div className="helpline-hours">{hl.type} · {hl.hours}</div>
                    </div>
                    <a
                      href={`tel:${hl.number.replace(/\D/g, '')}`}
                      className="helpline-number"
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <Phone size={13} />
                      {hl.number}
                    </a>
                  </motion.div>
                ))}
              </div>

              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: 4 }}>
                Your life has value. This moment will pass. Please reach out. 🌱
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

import { motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { useAppStore } from '../store/appStore'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useAppStore()

  return (
    <motion.button
      id="theme-toggle"
      className="theme-toggle"
      onClick={toggleTheme}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      whileTap={{ scale: 0.9 }}
    >
      <motion.div
        className="theme-toggle-thumb"
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      >
        {theme === 'dark' ? <Moon size={11} /> : <Sun size={11} />}
      </motion.div>
    </motion.button>
  )
}

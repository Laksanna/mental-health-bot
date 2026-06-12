import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, Eye, EyeOff, LogIn } from 'lucide-react'
import { useAppStore } from '../store/appStore'
import ThemeToggle from '../components/ThemeToggle'

export default function LoginPage() {
  const navigate = useNavigate()
  const { setUser } = useAppStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (!email || !password) {
        setError('Please fill in all fields')
        setLoading(false)
        return
      }

      // Call backend login endpoint
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.detail || 'Login failed')
        setLoading(false)
        return
      }

      // Store token and set user (token stored via setUser for consistency)
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
      }, data.access_token)

      navigate('/chat')
    } catch (err) {
      setError('Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <header className="app-header">
        <div className="header-logo">
          <Brain size={22} className="logo-icon" />
          <span className="logo-text">Serenity</span>
        </div>
        <ThemeToggle />
      </header>

      <div className="auth-page">
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="auth-header">
            <div className="auth-title-icon">
              <Brain size={32} color="var(--color-indigo)" />
            </div>
            <h1 className="auth-title">Welcome Back</h1>
            <p className="auth-subtitle">Log in to access your mental health companion</p>
          </div>

          <form onSubmit={handleLogin} className="auth-form">
            {error && (
              <motion.div
                className="auth-error"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {error}
              </motion.div>
            )}

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              className="btn btn-primary btn-large"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <>
                  <span className="loader" />
                  Logging in...
                </>
              ) : (
                <>
                  <LogIn size={16} />
                  Log In
                </>
              )}
            </motion.button>
          </form>

          <div className="auth-divider">or continue with email</div>

          <div className="auth-footer">
            <p>Don't have an account?</p>
            <Link to="/register" className="auth-link">
              Create one here
            </Link>
          </div>
        </motion.div>

        <motion.div
          className="auth-benefits"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <div className="benefit-item">
            <div className="benefit-icon">💭</div>
            <div>
              <div className="benefit-title">Emotion Recognition</div>
              <div className="benefit-text">Real-time facial emotion detection</div>
            </div>
          </div>
          <div className="benefit-item">
            <div className="benefit-icon">📊</div>
            <div>
              <div className="benefit-title">Mood Tracking</div>
              <div className="benefit-text">Track your emotional patterns over time</div>
            </div>
          </div>
          <div className="benefit-item">
            <div className="benefit-icon">🤝</div>
            <div>
              <div className="benefit-title">AI Support</div>
              <div className="benefit-text">Empathetic AI companion available 24/7</div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

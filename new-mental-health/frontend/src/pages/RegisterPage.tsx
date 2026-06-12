import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, Eye, EyeOff, UserPlus } from 'lucide-react'
import { useAppStore } from '../store/appStore'
import ThemeToggle from '../components/ThemeToggle'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setUser } = useAppStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [agreed, setAgreed] = useState(false)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // Validation
      if (!name || !email || !password || !confirmPassword) {
        setError('Please fill in all fields')
        setLoading(false)
        return
      }

      if (name.length < 2) {
        setError('Name must be at least 2 characters')
        setLoading(false)
        return
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters')
        setLoading(false)
        return
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match')
        setLoading(false)
        return
      }

      if (!agreed) {
        setError('Please accept the terms and conditions')
        setLoading(false)
        return
      }

      // Call backend register endpoint
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.detail || 'Registration failed')
        setLoading(false)
        return
      }

      // Store token and set user
      setUser({
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
      }, data.access_token)

      navigate('/chat')
    } catch (err) {
      setError('Registration failed. Please try again.')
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
            <h1 className="auth-title">Join Serenity</h1>
            <p className="auth-subtitle">Create your account to get started</p>
          </div>

          <form onSubmit={handleRegister} className="auth-form">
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
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </div>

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

            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  className="form-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirm(!showConfirm)}
                  disabled={loading}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="form-checkbox">
              <input
                type="checkbox"
                id="terms"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                disabled={loading}
              />
              <label htmlFor="terms" className="checkbox-label">
                I agree to the{' '}
                <a href="#" className="auth-link" style={{ display: 'inline' }}>
                  Terms of Service
                </a>{' '}
                and{' '}
                <a href="#" className="auth-link" style={{ display: 'inline' }}>
                  Privacy Policy
                </a>
              </label>
            </div>

            <motion.button
              type="submit"
              className="btn btn-primary btn-large"
              disabled={loading || !agreed}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <>
                  <span className="loader" />
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Create Account
                </>
              )}
            </motion.button>
          </form>

          <div className="auth-footer">
            <p>Already have an account?</p>
            <Link to="/login" className="auth-link">
              Log in here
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
            <div className="benefit-icon">🔐</div>
            <div>
              <div className="benefit-title">Secure & Private</div>
              <div className="benefit-text">Your data is encrypted and private</div>
            </div>
          </div>
          <div className="benefit-item">
            <div className="benefit-icon">📝</div>
            <div>
              <div className="benefit-title">Session History</div>
              <div className="benefit-text">Access your chat history anytime</div>
            </div>
          </div>
          <div className="benefit-item">
            <div className="benefit-icon">🌙</div>
            <div>
              <div className="benefit-title">Always Available</div>
              <div className="benefit-text">Support whenever you need it</div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

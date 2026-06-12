import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { Brain, TrendingUp, Activity, Calendar, Smile, LogOut, BarChart3 } from 'lucide-react'
import { apiClient } from '../api/client'
import { useAppStore } from '../store/appStore'
import ThemeToggle from '../components/ThemeToggle'
import SafetyOverlay from '../components/SafetyOverlay'

const EMOTION_COLORS: Record<string, string> = {
  happy:    '#fbbf24',
  sad:      '#60a5fa',
  angry:    '#f87171',
  fear:     '#c084fc',
  surprise: '#34d399',
  disgust:  '#a3e635',
  neutral:  '#94a3b8',
}

interface MoodEntry {
  id: number
  dominant_emotion: string
  emotion_scores: Record<string, number>
  hidden_distress: boolean
  incongruence_level?: string  // none, hidden_distress, masked_depression, congruent_crisis
  incongruence_type?: string   // Detailed type
  created_at: string
  message_preview: string
}

function groupByDay(entries: MoodEntry[]) {
  const map: Record<string, Record<string, number[]>> = {}
  
  // Initialize all expected emotions
  const allEmotions = ['happy', 'sad', 'fear', 'angry', 'surprise', 'disgust', 'neutral']
  
  for (const e of entries) {
    const day = e.created_at.slice(0, 10)
    if (!map[day]) {
      map[day] = {}
      // Initialize all emotions for this day
      for (const emotion of allEmotions) {
        map[day][emotion] = []
      }
    }
    for (const [emotion, score] of Object.entries(e.emotion_scores)) {
      if (!map[day][emotion]) map[day][emotion] = []
      map[day][emotion].push(score)
    }
  }
  
  return Object.entries(map).map(([date, emotions]) => {
    const row: Record<string, number | string> = { date }
    // Calculate averages for all emotions, defaulting to 0 if no data
    for (const emotion of allEmotions) {
      const scores = emotions[emotion] || []
      row[emotion] = scores.length > 0 
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0
    }
    return row
  }).sort((a, b) => (a.date as string).localeCompare(b.date as string))
}

function countEmotions(entries: MoodEntry[]) {
  const counts: Record<string, number> = {}
  for (const e of entries) {
    counts[e.dominant_emotion] = (counts[e.dominant_emotion] ?? 0) + 1
  }
  return Object.entries(counts).map(([name, value]) => ({ name, value }))
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-card" style={{ padding: '10px 14px', border: '1px solid var(--border)' }}>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>{label}</p>
      {payload.map((p: { dataKey: string; color: string; value: number }) => (
        <p key={p.dataKey} style={{ fontSize: '0.82rem', color: p.color }}>
          {p.dataKey}: {p.value}%
        </p>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, logout } = useAppStore()
  const [entries, setEntries] = useState<MoodEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showProfilePopup, setShowProfilePopup] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        console.log('[Dashboard] Fetching history for user:', user?.id)
        // Use authenticated endpoint — fetches by user_id, not session_id
        const { data } = await apiClient.get('/api/history/user/me?days=7')
        console.log('[Dashboard] History response:', data)
        const entries = data.entries ?? []
        console.log('[Dashboard] Parsed entries:', entries)
        if (entries.length > 0) {
          console.log('[Dashboard] First entry structure:', entries[0])
          console.log('[Dashboard] First entry emotion_scores:', entries[0].emotion_scores, typeof entries[0].emotion_scores)
        }
        setEntries(entries)
      } catch (err) {
        console.error('[Dashboard] History fetch error:', err)
        setEntries([])
      } finally {
        setLoading(false)
      }
    }
    if (user) fetchHistory()
    else setLoading(false)
  }, [user])

  const chartData = groupByDay(entries)
  const pieData = countEmotions(entries)
  
  // Debug: Log chart data after calculation
  useEffect(() => {
    console.log('[Dashboard] Chart data calculated:', chartData)
    console.log('[Dashboard] Pie data calculated:', pieData)
    console.log('[Dashboard] Total entries:', entries.length)
  }, [chartData, pieData, entries])
  
  // Count entries with any incongruence (new system) or hidden_distress flag (legacy)
  const hiddenDistressCount = entries.filter((e: MoodEntry) => 
    (e.incongruence_level && e.incongruence_level !== 'none') || e.hidden_distress
  ).length

  const topEmotion =
    pieData.length > 0
      ? pieData.reduce((a, b) => (a.value > b.value ? a : b)).name
      : 'neutral'

  const stats = [
    { label: 'Total Check-ins', value: entries.length, icon: Activity, sub: 'last 7 days' },
    { label: 'Most Frequent', value: topEmotion, icon: Smile, sub: 'dominant mood' },
    { label: 'Hidden Distress', value: hiddenDistressCount, icon: TrendingUp, sub: 'flagged sessions' },
    { label: 'Days Tracked', value: chartData.length, icon: Calendar, sub: 'unique days' },
  ]

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <Link to="/chat" className="header-logo">
          <Brain size={22} className="logo-icon" />
          <span className="logo-text">Serenity</span>
        </Link>
        <nav className="header-nav">
          <Link
            to="/chat"
            className="nav-link"
          >
            <BarChart3 size={14} />
            Back to Chat
          </Link>
          <button
            onClick={handleLogout}
            className="nav-link"
            style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            <LogOut size={14} />
            Logout
          </button>
          
          {/* User Profile Avatar with Popup */}
          {user && (
            <div className="user-avatar-container">
              <div 
                className="user-avatar-nav" 
                title={user.name}
                onClick={() => setShowProfilePopup(!showProfilePopup)}
              >
                <span className="avatar-initial">{user.name?.charAt(0).toUpperCase()}</span>
                <span className="avatar-tooltip">{user.name}</span>
              </div>
              
              {/* Profile Popup */}
              {showProfilePopup && (
                <motion.div
                  className="profile-popup"
                  initial={{ opacity: 0, scale: 0.95, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="popup-header">
                    <div className="popup-avatar">
                      {user.name?.charAt(0).toUpperCase()}
                    </div>
                  </div>
                  <div className="popup-content">
                    <p className="popup-label">Name</p>
                    <p className="popup-value">{user.name}</p>
                    <p className="popup-label">Email</p>
                    <p className="popup-value">{user.email}</p>
                  </div>
                </motion.div>
              )}
            </div>
          )}
          
          <ThemeToggle />
        </nav>
      </header>

      <div className="dashboard-page">

        {/* Page title */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="dashboard-title">Mood Dashboard</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Your emotional journey over the last 7 days
          </p>
        </motion.div>

        {/* Stats */}
        <motion.div
          className="stats-grid"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              className="glass-card stat-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.07 }}
              whileHover={{ y: -3, boxShadow: 'var(--shadow-glow)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <s.icon size={16} color="var(--color-indigo)" />
                <span className="stat-label">{s.label}</span>
              </div>
              <div
                className="stat-value"
                style={{
                  color: s.label === 'Most Frequent'
                    ? EMOTION_COLORS[s.value as string] ?? 'var(--text-primary)'
                    : 'var(--text-primary)',
                  textTransform: 'capitalize',
                }}
              >
                {s.value}
              </div>
              <div className="stat-sub">{s.sub}</div>
            </motion.div>
          ))}
        </motion.div>

        {loading ? (
          <div className="no-data-state glass-card" style={{ padding: 60 }}>
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}>
              <Activity size={32} color="var(--color-indigo)" />
            </motion.div>
            <p>Loading your mood history…</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="no-data-state glass-card" style={{ padding: 60 }}>
            <Smile size={40} color="var(--color-indigo)" style={{ opacity: 0.5 }} />
            <p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No data yet</p>
            <p>Start a conversation on the chat page to build your mood timeline.</p>
            <Link to="/" className="btn btn-primary" style={{ marginTop: 8 }}>
              Go to Chat
            </Link>
          </div>
        ) : (
          <>
            {/* Area chart */}
            <motion.div
              className="glass-card chart-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <p className="chart-title">Emotion Trends — Last 7 Days</p>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    {Object.entries(EMOTION_COLORS).map(([e, c]) => (
                      <linearGradient key={e} id={`grad-${e}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="10%" stopColor={c} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={c} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip content={<CustomTooltip />} />
                  {['happy', 'sad', 'fear', 'angry'].map((e) => (
                    <Area
                      key={e}
                      type="monotone"
                      dataKey={e}
                      stroke={EMOTION_COLORS[e]}
                      strokeWidth={2}
                      fill={`url(#grad-${e})`}
                      dot={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>

            {/* Pie chart */}
            <motion.div
              className="glass-card chart-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <p className="chart-title">Emotion Distribution</p>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart margin={{ top: 0, right: 0, bottom: 20, left: 0 }}>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="35%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }: { name: string; percent: number }) => `${name} ${Math.round(percent * 100)}%`}
                    labelLine={false}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={EMOTION_COLORS[entry.name] ?? '#94a3b8'} />
                    ))}
                  </Pie>
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(v: string) => <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{v}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>

            {/* Recent entries table */}
            <motion.div
              className="glass-card chart-card"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <p className="chart-title">Recent Sessions</p>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      {['Time', 'Emotion', 'Hidden Distress', 'Preview'].map((h) => (
                        <th key={h} style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...entries].reverse().slice(0, 10).map((e) => (
                      <tr key={e.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '10px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(e.created_at).toLocaleString('en', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ color: EMOTION_COLORS[e.dominant_emotion] ?? '#94a3b8', fontWeight: 600, textTransform: 'capitalize' }}>
                            {e.dominant_emotion}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          {(() => {
                            const level = e.incongruence_level
                            if (level === 'congruent_crisis') {
                              return <span style={{ color: '#ff4444', fontSize: '0.72rem', fontWeight: 600 }}>🚨 Crisis</span>
                            }
                            if (level === 'masked_depression') {
                              return <span style={{ color: 'var(--color-amber)', fontSize: '0.72rem', fontWeight: 600 }}>⚠️ Masked</span>
                            }
                            if (level === 'hidden_distress') {
                              return <span style={{ color: 'var(--color-amber)', fontSize: '0.72rem' }}>⚠️ Hidden</span>
                            }
                            // Fallback to legacy hidden_distress flag
                            if (e.hidden_distress) {
                              return <span style={{ color: 'var(--color-amber)', fontSize: '0.72rem' }}>⚠ Flagged</span>
                            }
                            return <span style={{ color: 'var(--text-muted)' }}>—</span>
                          })()}
                        </td>
                        <td style={{ padding: '10px 12px', color: 'var(--text-secondary)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {e.message_preview}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </>
        )}
      </div>

      <SafetyOverlay />
    </div>
  )
}

import { useState, useEffect } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { supabase } from './supabase'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const today = () => new Date().toISOString().split('T')[0]

const fmt = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().split('T')[0]
}

const startOfWeek = () => {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d.toISOString().split('T')[0]
}

const startOfMonth = () => {
  const d = new Date()
  d.setDate(1)
  return d.toISOString().split('T')[0]
}

export default function App() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ date: today(), leads: '', sessions: '' })
  const [saving, setSaving] = useState(false)
  const [goalLeads, setGoalLeads] = useState(() => parseInt(localStorage.getItem('goalLeads') || '50'))
  const [goalSessions, setGoalSessions] = useState(() => parseInt(localStorage.getItem('goalSessions') || '80'))
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    setLoading(true)
    setError(null)
    const thirtyDaysAgo = daysAgo(30)
    const { data, error } = await supabase
      .from('daily_logs')
      .select('*')
      .gte('date', thirtyDaysAgo)
      .order('date', { ascending: false })
    if (error) {
      setError(error.message)
    } else {
      setLogs(data || [])
    }
    setLoading(false)
  }

  const handleSave = async () => {
    if (!form.date) return
    setSaving(true)
    const payload = {
      date: form.date,
      leads: parseInt(form.leads) || 0,
      sessions: parseInt(form.sessions) || 0,
    }
    const { error } = await supabase
      .from('daily_logs')
      .upsert(payload, { onConflict: 'date' })
    setSaving(false)
    if (!error) {
      setShowModal(false)
      setForm({ date: today(), leads: '', sessions: '' })
      fetchLogs()
    } else {
      alert('Error saving: ' + error.message)
    }
  }

  const handleDelete = async (id) => {
    await supabase.from('daily_logs').delete().eq('id', id)
    fetchLogs()
  }

  const updateGoal = (key, val) => {
    const n = parseInt(val) || 0
    if (key === 'leads') {
      setGoalLeads(n)
      localStorage.setItem('goalLeads', n)
    } else {
      setGoalSessions(n)
      localStorage.setItem('goalSessions', n)
    }
  }

  const todayStr = today()
  const weekStart = startOfWeek()
  const monthStart = startOfMonth()

  const sum = (field, from, to = todayStr) =>
    logs
      .filter((l) => l.date >= from && l.date <= to)
      .reduce((acc, l) => acc + (l[field] || 0), 0)

  const kpi = {
    todayLeads: sum('leads', todayStr),
    weekLeads: sum('leads', weekStart),
    monthLeads: sum('leads', monthStart),
    todaySessions: sum('sessions', todayStr),
    weekSessions: sum('sessions', weekStart),
    monthSessions: sum('sessions', monthStart),
  }

  const conversion =
    kpi.monthLeads > 0
      ? ((kpi.monthSessions / kpi.monthLeads) * 100).toFixed(1)
      : '0.0'

  const last14 = Array.from({ length: 14 }, (_, i) => daysAgo(13 - i))
  const logMap = Object.fromEntries(logs.map((l) => [l.date, l]))
  const chartLabels = last14.map((d) =>
    new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  )
  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Leads',
        data: last14.map((d) => logMap[d]?.leads || 0),
        backgroundColor: 'rgba(119, 0, 204, 0.75)',
        borderRadius: 6,
        borderSkipped: false,
      },
      {
        label: 'Sessions',
        data: last14.map((d) => logMap[d]?.sessions || 0),
        backgroundColor: 'rgba(244, 116, 59, 0.75)',
        borderRadius: 6,
        borderSkipped: false,
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#EEF0F2',
          font: { family: 'League Spartan', size: 13, weight: '600' },
          usePointStyle: true,
          pointStyleWidth: 10,
        },
      },
      tooltip: {
        backgroundColor: '#1e0035',
        borderColor: 'rgba(119,0,204,0.4)',
        borderWidth: 1,
        titleColor: '#EEF0F2',
        bodyColor: '#EEF0F2',
        titleFont: { family: 'League Spartan', weight: '700' },
      },
    },
    scales: {
      x: {
        ticks: { color: 'rgba(238,240,242,0.5)', font: { size: 11 } },
        grid: { color: 'rgba(119,0,204,0.08)' },
        border: { color: 'rgba(119,0,204,0.2)' },
      },
      y: {
        ticks: { color: 'rgba(238,240,242,0.5)', font: { size: 11 } },
        grid: { color: 'rgba(119,0,204,0.08)' },
        border: { color: 'rgba(119,0,204,0.2)' },
        beginAtZero: true,
      },
    },
  }

  const dateDisplay = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '1.5rem' }}>
      {/* Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '2rem',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: 'League Spartan',
              fontSize: '1.8rem',
              fontWeight: 900,
              letterSpacing: '-0.01em',
              color: '#EEF0F2',
              lineHeight: 1.1,
            }}
          >
            Applied Fitness & Nutrition
          </h1>
          <p
            style={{
              fontFamily: 'League Spartan',
              fontWeight: 600,
              fontSize: '0.85rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'rgba(238,240,242,0.5)',
              marginTop: '0.2rem',
            }}
          >
            Operations Dashboard
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
          <span
            style={{
              fontFamily: 'League Spartan',
              fontWeight: 600,
              fontSize: '0.85rem',
              color: 'rgba(238,240,242,0.55)',
            }}
          >
            {dateDisplay}
          </span>
          <button className="btn-primary" onClick={() => setShowModal(true)}>
            + Log Today&apos;s Numbers
          </button>
        </div>
      </header>

      {error && (
        <div
          style={{
            background: 'rgba(255,107,107,0.1)',
            border: '1px solid rgba(255,107,107,0.4)',
            borderRadius: 8,
            padding: '0.75rem 1rem',
            marginBottom: '1.5rem',
            color: '#ff6b6b',
            fontFamily: 'League Spartan',
            fontWeight: 600,
          }}
        >
          ⚠ {error}
        </div>
      )}

      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <KpiCard label="Today's Leads" value={kpi.todayLeads} accent="#7700CC" />
        <KpiCard label="This Week's Leads" value={kpi.weekLeads} accent="#7700CC" />
        <KpiCard label="This Month's Leads" value={kpi.monthLeads} accent="#7700CC" />
        <KpiCard label="Today's Sessions" value={kpi.todaySessions} accent="#F4743B" />
        <KpiCard label="This Week's Sessions" value={kpi.weekSessions} accent="#F4743B" />
        <KpiCard label="This Month's Sessions" value={kpi.monthSessions} accent="#F4743B" />
      </div>

      {/* Secondary Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div className="card card-glow">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.75rem',
            }}
          >
            <span
              style={{
                fontFamily: 'League Spartan',
                fontWeight: 700,
                fontSize: '0.85rem',
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'rgba(238,240,242,0.6)',
              }}
            >
              Monthly Lead Goal
            </span>
            <span style={{ fontSize: '0.85rem', color: 'rgba(238,240,242,0.5)' }}>
              {kpi.monthLeads} /{' '}
              <input
                className="goal-input"
                type="number"
                value={goalLeads}
                onChange={(e) => updateGoal('leads', e.target.value)}
              />
            </span>
          </div>
          <div className="progress-bar-track">
            <div
              className="progress-bar-fill"
              style={{ width: `${Math.min((kpi.monthLeads / goalLeads) * 100, 100)}%` }}
            />
          </div>
          <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'rgba(238,240,242,0.4)' }}>
            {goalLeads > 0
              ? `${((kpi.monthLeads / goalLeads) * 100).toFixed(0)}% of goal`
              : 'Set a goal above'}
          </p>
        </div>

        <div className="card card-glow">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.75rem',
            }}
          >
            <span
              style={{
                fontFamily: 'League Spartan',
                fontWeight: 700,
                fontSize: '0.85rem',
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'rgba(238,240,242,0.6)',
              }}
            >
              Monthly Session Goal
            </span>
            <span style={{ fontSize: '0.85rem', color: 'rgba(238,240,242,0.5)' }}>
              {kpi.monthSessions} /{' '}
              <input
                className="goal-input"
                type="number"
                value={goalSessions}
                onChange={(e) => updateGoal('sessions', e.target.value)}
              />
            </span>
          </div>
          <div className="progress-bar-track">
            <div
              className="progress-bar-fill"
              style={{
                width: `${Math.min((kpi.monthSessions / goalSessions) * 100, 100)}%`,
                background: 'linear-gradient(90deg, #F4743B, #ff9a6b)',
              }}
            />
          </div>
          <p style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'rgba(238,240,242,0.4)' }}>
            {goalSessions > 0
              ? `${((kpi.monthSessions / goalSessions) * 100).toFixed(0)}% of goal`
              : 'Set a goal above'}
          </p>
        </div>

        <div className="card card-glow" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: `conic-gradient(#7700CC ${parseFloat(conversion) * 3.6}deg, rgba(119,0,204,0.15) 0deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: '50%',
                background: 'var(--card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  fontFamily: 'League Spartan',
                  fontWeight: 800,
                  fontSize: '0.95rem',
                  color: '#EEF0F2',
                }}
              >
                {conversion}%
              </span>
            </div>
          </div>
          <div>
            <p
              style={{
                fontFamily: 'League Spartan',
                fontWeight: 700,
                fontSize: '0.85rem',
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'rgba(238,240,242,0.6)',
              }}
            >
              Lead → Session
            </p>
            <p
              style={{
                fontFamily: 'League Spartan',
                fontWeight: 800,
                fontSize: '1.6rem',
                color: '#EEF0F2',
                marginTop: '0.2rem',
              }}
            >
              {conversion}%
            </p>
            <p style={{ fontSize: '0.78rem', color: 'rgba(238,240,242,0.4)', marginTop: '0.15rem' }}>
              Conversion rate this month
            </p>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="card card-glow" style={{ marginBottom: '1.5rem' }}>
        <h3
          style={{
            fontFamily: 'League Spartan',
            fontWeight: 700,
            fontSize: '0.85rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'rgba(238,240,242,0.5)',
            marginBottom: '1.25rem',
          }}
        >
          Last 14 Days — Leads vs Sessions
        </h3>
        <div style={{ height: 260 }}>
          <Bar data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* Data Table */}
      <div className="card card-glow">
        <h3
          style={{
            fontFamily: 'League Spartan',
            fontWeight: 700,
            fontSize: '0.85rem',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'rgba(238,240,242,0.5)',
            marginBottom: '1.25rem',
          }}
        >
          Data Log — Last 30 Days
        </h3>
        <div className="table-container">
          {loading ? (
            <p style={{ color: 'rgba(238,240,242,0.4)', padding: '1rem 0' }}>Loading...</p>
          ) : logs.length === 0 ? (
            <p style={{ color: 'rgba(238,240,242,0.4)', padding: '1rem 0' }}>
              No entries yet. Click &quot;Log Today&apos;s Numbers&quot; to get started.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Leads</th>
                  <th>Sessions</th>
                  <th>Conversion</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ fontWeight: 600 }}>{fmt(log.date)}</td>
                    <td style={{ color: '#a060ff', fontWeight: 700 }}>{log.leads}</td>
                    <td style={{ color: '#F4743B', fontWeight: 700 }}>{log.sessions}</td>
                    <td>
                      {log.leads > 0
                        ? `${((log.sessions / log.leads) * 100).toFixed(0)}%`
                        : '—'}
                    </td>
                    <td>
                      <button className="btn-danger" onClick={() => handleDelete(log.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <p
        style={{
          textAlign: 'center',
          marginTop: '2rem',
          fontSize: '0.75rem',
          color: 'rgba(238,240,242,0.2)',
          fontFamily: 'League Spartan',
          letterSpacing: '0.05em',
        }}
      >
        APPLIED FITNESS & NUTRITION · WILLIAMSVILLE, NY
      </p>

      {/* Log Modal */}
      {showModal && (
        <div
          className="modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setShowModal(false)}
        >
          <div className="modal">
            <h2
              style={{
                fontFamily: 'League Spartan',
                fontWeight: 800,
                fontSize: '1.4rem',
                marginBottom: '1.5rem',
                color: '#EEF0F2',
              }}
            >
              Log Today&apos;s Numbers
            </h2>

            <div className="form-group">
              <label className="form-label">Date</label>
              <input
                className="form-input"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">New Leads</label>
              <input
                className="form-input"
                type="number"
                min="0"
                placeholder="0"
                value={form.leads}
                onChange={(e) => setForm({ ...form, leads: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1.75rem' }}>
              <label className="form-label">Sessions Completed</label>
              <input
                className="form-input"
                type="number"
                min="0"
                placeholder="0"
                value={form.sessions}
                onChange={(e) => setForm({ ...form, sessions: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Entry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function KpiCard({ label, value, accent }) {
  return (
    <div
      className="card"
      style={{
        borderColor: `${accent}40`,
        boxShadow: `0 0 20px ${accent}18, inset 0 1px 0 ${accent}30`,
      }}
    >
      <p
        style={{
          fontFamily: 'League Spartan',
          fontWeight: 700,
          fontSize: '0.75rem',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: 'rgba(238,240,242,0.5)',
          marginBottom: '0.6rem',
        }}
      >
        {label}
      </p>
      <p
        className="kpi-value"
        style={{ color: accent === '#F4743B' ? '#F4743B' : '#a060ff' }}
      >
        {value}
      </p>
    </div>
  )
}

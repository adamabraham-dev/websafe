import { useState, useEffect } from 'react'
import './Leaderboard.css'

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function StarRating({ value }) {
  return (
    <span className="star-rating">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={i <= Math.round(value) ? 'star filled' : 'star'}>★</span>
      ))}
      <span className="rating-value">{value}</span>
    </span>
  )
}

function RiskBadge({ level }) {
  return <span className={`risk-badge risk-badge--${level}`}>{level}</span>
}

function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState([])
  const [recent, setRecent] = useState([])

  useEffect(() => {
    fetch('/api/recent')
      .then(r => r.json())
      .then(data => setRecent(data.recent || []))
      .catch(console.error)
  }, [])

  useEffect(() => {
    const es = new EventSource('/api/leaderboard/stream')
    es.addEventListener('leaderboard', (e) => setLeaderboard(JSON.parse(e.data)))
    return () => es.close()
  }, [])

  return (
    <div className="leaderboard-page">

      <div className="leaderboard-header">
        <h1>Leaderboard</h1>
        <p>Live community trust ratings and recent analyses</p>
      </div>

      <section className="lb-section">
        <h2>Trust Leaderboard <span className="live-badge">LIVE</span></h2>
        {leaderboard.length === 0 ? (
          <p className="lb-empty">No ratings submitted yet.</p>
        ) : (
          <table className="lb-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Domain</th>
                <th>Avg Rating</th>
                <th>Total Ratings</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((entry, i) => (
                <tr key={entry.domain}>
                  <td className="lb-rank">#{i + 1}</td>
                  <td className="lb-domain">
                    <div className="lb-domain-inner">
                      <img
                        src={`https://www.google.com/s2/favicons?domain=${entry.domain}&sz=32`}
                        alt=""
                      />
                      {entry.domain}
                    </div>
                  </td>
                  <td><StarRating value={entry.averageRating} /></td>
                  <td className="lb-count">{entry.ratingCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="lb-section">
        <h2>Recent Analyses</h2>
        {recent.length === 0 ? (
          <p className="lb-empty">No analyses yet.</p>
        ) : (
          <table className="lb-table">
            <thead>
              <tr>
                <th>Domain</th>
                <th>Risk Score</th>
                <th>Risk Level</th>
                <th>Source</th>
                <th>Analysed</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((item) => (
                <tr key={item.domain + item.analysed_at}>
                  <td className="lb-domain">
                    <div className="lb-domain-inner">
                      {!item.domain?.startsWith('manual-') && (
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${item.domain}&sz=32`}
                          alt=""
                        />
                      )}
                      {item.domain?.startsWith('manual-') ? 'Manual Analysis' : item.domain}
                    </div>
                  </td>
                  <td className="lb-score">{item.risk_score}/100</td>
                  <td><RiskBadge level={item.risk_level} /></td>
                  <td className="lb-source">{item.source}</td>
                  <td className="lb-time">{timeAgo(item.analysed_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

    </div>
  )
}

export default Leaderboard

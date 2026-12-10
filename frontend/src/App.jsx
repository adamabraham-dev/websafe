import './App.css'
import { useState, useEffect, useCallback } from 'react'

function timeAgo(dateStr) {
  if (!dateStr) return null
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
import ManualSiteForm from './ManualSiteForm.jsx'
import { RadarGraph } from './components/Radar'
import { CATEGORY_DESCRIPTIONS } from './components/category-descriptions'
import { ConveyorBelt } from './components/ConveyorBelt'
import Leaderboard from './Leaderboard.jsx'

function RatingWidget({ domain, token }) {
  const [selected, setSelected] = useState(0)
  const [hovering, setHovering] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [previousRating, setPreviousRating] = useState(null)

  useEffect(() => {
    fetch(`/api/ratings/check?domain=${encodeURIComponent(domain)}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => { if (data.exists) setPreviousRating(data.previousRating) })
      .catch(() => {})
  }, [domain, token])

  const handleSubmit = async () => {
    if (!selected) return
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/rate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ domain, rating: selected })
      })
      if (!response.ok) {
        const data = await response.json()
        setError(data.error || 'Rating failed.')
        return
      }
      setSubmitted(true)
    } catch {
      setError('Rating failed. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) return <p className="rating-submitted">Rating submitted. Thanks!</p>

  return (
    <div className="rating-widget">
      {previousRating !== null && (
        <p className="rating-previous">You've already rated this — submitting will update your previous rating of {previousRating}/5</p>
      )}
      <p className="rating-prompt">Rate this site's trustworthiness:</p>
      <div className="rating-stars">
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            className={`star-btn${n <= (hovering || selected) ? ' active' : ''}`}
            onMouseEnter={() => setHovering(n)}
            onMouseLeave={() => setHovering(0)}
            onClick={() => setSelected(n)}
          >★</button>
        ))}
      </div>
      {selected > 0 && (
        <button className="rating-submit-btn" onClick={handleSubmit} disabled={loading}>
          {loading ? 'Submitting...' : 'Submit Rating'}
        </button>
      )}
      {error && <p className="rating-error">{error}</p>}
    </div>
  )
}

function App({ view, token }) {
  const [showManual, setShowManual] = useState(false)
  const [domain, setDomain] = useState('')
  const [result, setResult] = useState(null)
  const [alternatives, setAlternatives] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [hoveredCategory, setHoveredCategory] = useState(null)

  const revealRef = useCallback((el) => {
    if (!el) return
    const ob = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.dataset.visible = ''; ob.disconnect() }
    }, { threshold: 0.1 })
    ob.observe(el)
  }, [])


  const handleSearch = async () => {
    if (!domain) return
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain })
      })
      const data = await response.json()
      if (data.error) {
        setError(data.error)
      } else if (data.requiresManualInput) {
        setShowManual(true)
      } else {
        setResult(data)
        setAlternatives(data.alternatives ?? [])
      }
    } catch (err) {
      setError('Could not reach the backend. Is it running?')
      console.error('Analysis failed:', err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {view === 'leaderboard' && <Leaderboard />}
      {view === 'analyse' && <div className="hero-container">
        <h1 className="hero-title">WebSafe</h1>

        <div className="hero-description">
          <h2>Your Digital Security Companion</h2>
          <p>Protect your online presence effortlessly. WebSafe keeps your personal and business data secure, letting you focus on what matters most.</p>
        </div>

        <ConveyorBelt onSelect={(d) => setDomain(d)} />

        <div className="search-container">
          <input
            type="text"
            placeholder="Search a domain e.g. google.com"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="search-input"
          />
          <button
            className="mainButton"
            onClick={handleSearch}
            disabled={loading}
          >
            {loading ? 'Analysing...' : 'Analyse'}
          </button>
          <button
            className="Manual-policy-button"
            onClick={() => setShowManual(true)}
          >
            Can't find your site?
          </button>
        </div>
        {error && <p className="analyse-error">{error}</p>}

        {result && (
          <div className="result-card spotlight" data-reveal ref={revealRef}>
            <div className="result-card-header">
              {!result.domain?.startsWith('manual-') && (
                <img
                  className="result-card-favicon"
                  src={`https://www.google.com/s2/favicons?domain=${result.domain}&sz=64`}
                  alt={result.name || result.domain}
                />
              )}
              <h2>{result.domain?.startsWith('manual-') ? (result.name && !result.name.startsWith('manual-') ? result.name : 'Manual Analysis') : (result.name || result.domain)}</h2>
            </div>
            <h3>Risk Score: {result.riskScore ?? result.risk_score}/100 ({result.riskLevel ?? result.risk_level})</h3>
            <p><strong>Industry:</strong> {result.industry}</p>
            <p><strong>Source:</strong> {result.source}</p>
            {result.tosdrGrade && <p><strong>ToS;DR Grade:</strong> {result.tosdrGrade}</p>}
            {timeAgo(result.analysed_at ?? result.analysedAt) && (
              <p className="result-checked">Last checked: {timeAgo(result.analysed_at ?? result.analysedAt)}</p>
            )}

            {token && <RatingWidget key={result.domain} domain={result.domain} token={token} />}
          </div>
        )}

        {result && (
          <div className='results-container spotlight' data-reveal ref={revealRef}>
            <div className='results-text-content'>
              <div className="result-card-header">
                {!result.domain?.startsWith('manual-') && (
                  <img
                    className="result-card-favicon"
                    src={`https://www.google.com/s2/favicons?domain=${result.domain}&sz=64`}
                    alt={result.name || result.domain}
                  />
                )}
                <h3>{result.domain?.startsWith('manual-') ? (result.name && !result.name.startsWith('manual-') ? result.name : 'Manual Analysis') : (result.name || result.domain)}</h3>
              </div>
              {Object.keys(CATEGORY_DESCRIPTIONS).map((key) => (
                <div
                  key={key}
                  className={`category-row${hoveredCategory === key ? ' category-row--active' : ''}`}
                  onMouseEnter={() => setHoveredCategory(key)}
                  onMouseLeave={() => setHoveredCategory(null)}
                >
                  <span className='category-label'>{CATEGORY_DESCRIPTIONS[key].label}</span>
                  <span className='category-score'>{result.categories?.[key]?.score ?? 50}/100</span>
                  {hoveredCategory === key && (
                    <div className='category-tooltip'>
                      {result.categories?.[key]?.insight || 'Analysis not available for this category.'}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className='radarGraph'>
              <RadarGraph categories={result.categories} />
            </div>
          </div>
        )}

        {alternatives?.length > 0 && (
          <div className="alternatives-container" data-reveal ref={revealRef}>
            <h3 className="alternatives-title">Privacy-Friendly Alternatives</h3>
            <div className="alternatives-list">
              {alternatives.map((alt) => (
                <div key={alt.domain} className="alternative-card">
                  <img
                    className="result-card-favicon"
                    src={`https://www.google.com/s2/favicons?domain=${alt.domain}&sz=64`}
                    alt={alt.domain}
                  />
                  <div className="alternative-info">
                    <span className="alternative-domain">{alt.domain}</span>
                    <span className="alternative-score">Risk: {alt.risk_score}/100 ({alt.risk_level})</span>
                    {alt.tosdr_grade && <span className="alternative-grade">ToS;DR: {alt.tosdr_grade}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div className="explanation-container spotlight" data-reveal ref={revealRef}>
            <h1 className="explanation-title">Don't Understand?</h1>
            <div className="explanation-body">
              <p className="explanation-intro">
                WebSafe analyses a site's privacy policy — sourced from our ToS;DR database or processed
                by Gemini AI — and scores it across five categories. Each clause is rated <strong>high</strong>,{' '}
                <strong>medium</strong>, or <strong>low</strong> risk, then averaged per category and combined
                into a single weighted score from 0–100.
              </p>
              <div className="explanation-categories">
                <div className="explanation-category-card">
                  <span className="explanation-category-name">Data Sharing</span>
                  <span className="explanation-category-desc">How your data is shared or sold to other organisations.</span>
                </div>
                <div className="explanation-category-card">
                  <span className="explanation-category-name">Third Parties</span>
                  <span className="explanation-category-desc">Tracking, ad networks, and external service involvement.</span>
                </div>
                <div className="explanation-category-card">
                  <span className="explanation-category-name">User Rights</span>
                  <span className="explanation-category-desc">Your ability to access, correct, or delete your data.</span>
                </div>
                <div className="explanation-category-card">
                  <span className="explanation-category-name">Transparency</span>
                  <span className="explanation-category-desc">How clearly and honestly the policy is written.</span>
                </div>
                <div className="explanation-category-card">
                  <span className="explanation-category-name">Security</span>
                  <span className="explanation-category-desc">Practices in place to protect your data from breaches.</span>
                </div>
              </div>
              <p className="explanation-note">
                Category weights shift by industry — security is prioritised for healthcare and finance,
                while data sharing and third parties matter more for social platforms. A final score
                below 40 is <strong>low risk</strong>, 40–69 is <strong>medium risk</strong>, and 70 or above is <strong>high risk</strong>.
              </p>
            </div>
          </div>
        )}

      </div>}
      {view === 'analyse' && showManual && (
        <ManualSiteForm onClose={(data) => {
          setShowManual(false)
          if (data?.clauses) setResult(data)
        }} />
      )}
    </>
  )
}

export default App

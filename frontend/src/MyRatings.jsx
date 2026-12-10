import { useEffect, useState } from 'react'
import './MyRatings.css'

export default function MyRatings({ token }) {
  const [ratings, setRatings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch('/api/ratings', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        if (data.error) setError(data.error)
        else setRatings(data.ratings)
      })
      .catch(() => setError('Request failed. Is the backend running?'))
      .finally(() => setLoading(false))
  }, [token])

  if (loading) return (
    <div className="websafe-ratings-page">
      <p className="websafe-ratings-empty">Loading your ratings...</p>
    </div>
  )

  if (error) return (
    <div className="websafe-ratings-page">
      <p className="auth-error" style={{ textAlign: 'center', marginTop: '40px' }}>{error}</p>
    </div>
  )

  return (
    <div className="websafe-ratings-page">
      <div className="websafe-ratings-header">
        <h1>My Ratings</h1>
        <p>Your personal domain trust ratings</p>
      </div>

      <div className="websafe-ratings-section">
        {ratings.length === 0 ? (
          <p className="websafe-ratings-empty">
            You haven't rated any domains yet. Analyse a site and submit a rating to get started.
          </p>
        ) : (
          <table className="websafe-ratings-table">
            <thead>
              <tr>
                <th>Domain</th>
                <th>Your Rating</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {ratings.map(r => (
                <tr key={r.id}>
                  <td className="websafe-ratings-domain">
                    <div className="websafe-ratings-domain-inner">
                      {!r.domain?.startsWith('manual-') && (
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${r.domain}&sz=32`}
                          alt=""
                        />
                      )}
                      {r.domain}
                    </div>
                  </td>
                  <td>
                    <span className="websafe-ratings-star-rating">
                      {[1, 2, 3, 4, 5].map(i => (
                        <span key={i} className={i <= r.rating ? 'websafe-ratings-star websafe-ratings-star--filled' : 'websafe-ratings-star'}>★</span>
                      ))}
                    </span>
                  </td>
                  <td className="websafe-ratings-time">
                    {new Date(r.created_at).toLocaleDateString('en-GB', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

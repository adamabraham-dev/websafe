import { useState, useEffect } from 'react'
import App from './App.jsx'
import NavBar from '/components/navbar.jsx'
import MyRatings from './MyRatings.jsx'
import supabase from './lib/supabase'

export default function MainLayout() {
  const [view, setView] = useState('analyse')
  const [token, setToken] = useState(() => localStorage.getItem('ws_token') ?? null)
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ws_user')) } catch { return null }
  })

  const handleLogin = (session, loggedInUser) => {
    setToken(session.access_token)
    setUser(loggedInUser)
    localStorage.setItem('ws_token', session.access_token)
    localStorage.setItem('ws_user', JSON.stringify(loggedInUser))
  }

  const handleLogout = () => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('ws_token')
    localStorage.removeItem('ws_user')
    if (view === 'ratings') setView('analyse')
  }

  useEffect(() => {
    if (!supabase) return // running locally: Google sign-in isn't set up
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && !token) {
        handleLogin(session, session.user)
      }
    })
    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <NavBar
        onNavigate={setView}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />
      {view === 'ratings'
        ? <MyRatings token={token} />
        : <App view={view} token={token} />
      }
    </>
  )
}

import React, { useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import AuthModal from '../src/AuthModal.jsx'

const NavBar = ({ onNavigate, user, onLogin, onLogout }) => {
  const [showAuth, setShowAuth] = useState(false)

  const linkStyle = {
    color: 'rgba(255, 255, 255, 0.8)',
    transition: 'all 0.3s ease',
    marginRight: '20px'
  }

  return (
    <>
      <Navbar
        expand="lg"
        className="w-100 px-4 py-3"
        style={{
          backgroundColor: 'rgba(15, 15, 30, 0.8)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(100, 200, 255, 0.1)',
          boxShadow: '0 2px 20px rgba(0, 0, 0, 0.3)'
        }}
        variant="dark"
        fixed='top'
      >
        <Navbar.Brand
          href="#home"
          style={{
            fontSize: '1.5em',
            fontWeight: '700',
            background: 'linear-gradient(135deg, #64c8ff 0%, #4da8ff 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            letterSpacing: '-0.5px'
          }}
        >
          WebSafe
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="ms-auto" style={{ alignItems: 'center' }}>
            <Nav.Link
              href="#home"
              onClick={(e) => { e.preventDefault(); onNavigate('analyse') }}
              style={linkStyle}
              onMouseEnter={(e) => e.target.style.color = '#64c8ff'}
              onMouseLeave={(e) => e.target.style.color = 'rgba(255, 255, 255, 0.8)'}
            >
              Home
            </Nav.Link>
            <Nav.Link
              onClick={() => onNavigate('leaderboard')}
              style={linkStyle}
              onMouseEnter={(e) => e.target.style.color = '#64c8ff'}
              onMouseLeave={(e) => e.target.style.color = 'rgba(255, 255, 255, 0.8)'}
            >
              Leaderboard
            </Nav.Link>

            {user ? (
              <>
                <Nav.Link
                  onClick={() => onNavigate('ratings')}
                  style={linkStyle}
                  onMouseEnter={(e) => e.target.style.color = '#64c8ff'}
                  onMouseLeave={(e) => e.target.style.color = 'rgba(255, 255, 255, 0.8)'}
                >
                  My Ratings
                </Nav.Link>
                <Nav.Link
                  onClick={onLogout}
                  style={{ ...linkStyle, color: 'rgba(255, 255, 255, 0.5)' }}
                  onMouseEnter={(e) => e.target.style.color = '#ff6b6b'}
                  onMouseLeave={(e) => e.target.style.color = 'rgba(255, 255, 255, 0.5)'}
                >
                  Sign Out
                </Nav.Link>
                <span style={{
                  color: 'rgba(255,255,255,0.35)',
                  fontSize: '0.8em',
                  marginLeft: '4px',
                  maxWidth: '180px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {user.email}
                </span>
              </>
            ) : (
              <Nav.Link
                onClick={() => setShowAuth(true)}
                style={{ ...linkStyle, color: '#64c8ff', marginRight: 0 }}
                onMouseEnter={(e) => e.target.style.color = '#72d4ff'}
                onMouseLeave={(e) => e.target.style.color = '#64c8ff'}
              >
                Sign In
              </Nav.Link>
            )}
          </Nav>
        </Navbar.Collapse>
      </Navbar>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onLogin={(session, loggedInUser) => {
            onLogin(session, loggedInUser)
            setShowAuth(false)
          }}
        />
      )}
    </>
  )
}

export default NavBar;

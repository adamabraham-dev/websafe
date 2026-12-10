import { useRef, useEffect } from 'react'
import './ConveyorBelt.css'

const SITES = [
  { label: 'Google',            domain: 'google.com' },
  { label: 'YouTube',           domain: 'youtube.com' },
  { label: 'Facebook',          domain: 'facebook.com' },
  { label: 'Instagram',         domain: 'instagram.com' },
  { label: 'ChatGPT',           domain: 'chatgpt.com' },
  { label: 'Reddit',            domain: 'reddit.com' },
  { label: 'Wikipedia',         domain: 'wikipedia.org' },
  { label: 'X (Twitter)',       domain: 'x.com' },
  { label: 'WhatsApp',          domain: 'whatsapp.com' },
  { label: 'TikTok',            domain: 'tiktok.com' },
  { label: 'Amazon',            domain: 'amazon.com' },
  { label: 'Yahoo',             domain: 'yahoo.com' },
  { label: 'Bing',              domain: 'bing.com' },
  { label: 'DuckDuckGo',        domain: 'duckduckgo.com' },
  { label: 'Microsoft',         domain: 'microsoft.com' },
  { label: 'LinkedIn',          domain: 'linkedin.com' },
  { label: 'eBay',              domain: 'ebay.com' },
  { label: 'Walmart',           domain: 'walmart.com' },
  { label: 'NY Times',          domain: 'nytimes.com' },
  { label: 'Netflix',           domain: 'netflix.com' },
  { label: 'Fandom',            domain: 'fandom.com' },
  { label: 'Discord',           domain: 'discord.com' },
  { label: 'Pinterest',         domain: 'pinterest.com' },
  { label: 'Quora',             domain: 'quora.com' },
  { label: 'Baidu',             domain: 'baidu.com' },
  { label: 'Yandex',            domain: 'yandex.com' },
  { label: 'VK',                domain: 'vk.com' },
  { label: 'USPS',              domain: 'usps.com' },
  { label: 'Weather Channel',   domain: 'weather.com' },
  { label: 'Zoom',              domain: 'zoom.us' },
]

export const ConveyorBelt = ({ onSelect }) => {
  const trackRef = useRef(null)
  const posRef = useRef(0)
  const speedRef = useRef(0)
  const targetSpeedRef = useRef(0)
  const rafRef = useRef(null)

  const items = [...SITES, ...SITES]

  useEffect(() => {
    const track = trackRef.current
    const halfWidth = track.scrollWidth / 2
    const normalSpeed = halfWidth / (45 * 60)

    targetSpeedRef.current = normalSpeed
    speedRef.current = normalSpeed

    const animate = () => {
      speedRef.current += (targetSpeedRef.current - speedRef.current) * 0.04
      posRef.current -= speedRef.current
      if (Math.abs(posRef.current) >= halfWidth) {
        posRef.current += halfWidth
      }
      track.style.transform = `translateX(${posRef.current}px)`
      rafRef.current = requestAnimationFrame(animate)
    }

    rafRef.current = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const handleMouseEnter = () => { targetSpeedRef.current = 0 }
  const handleMouseLeave = () => {
    const halfWidth = trackRef.current.scrollWidth / 2
    targetSpeedRef.current = halfWidth / (45 * 60)
  }

  return (
    <div className='conveyor' onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <div className='conveyor-track' ref={trackRef}>
        {items.map((site, i) => (
          <div
            key={i}
            className='conveyor-bubble'
            onClick={() => onSelect(site.domain)}
          >
            <img
              className='conveyor-bubble-icon'
              src={`https://www.google.com/s2/favicons?domain=${site.domain}&sz=64`}
              alt={site.label}
            />
            <div className='conveyor-bubble-text'>
              <span className='conveyor-bubble-label'>{site.label}</span>
              <span className='conveyor-bubble-domain'>{site.domain}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

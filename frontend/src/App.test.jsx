import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

vi.mock('./components/Radar', () => ({
  RadarGraph: () => <div data-testid="radar-graph">Radar</div>,
}))

vi.mock('./components/ConveyorBelt', () => ({
  ConveyorBelt: ({ onSelect }) => (
    <button onClick={() => onSelect('from-belt.com')}>Pick domain</button>
  ),
}))

vi.mock('./Leaderboard.jsx', () => ({
  default: () => <div>Leaderboard View</div>,
}))

vi.mock('./ManualSiteForm.jsx', () => ({
  default: () => <div>Manual Form Modal</div>,
}))

describe('App', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  test('renders leaderboard view when requested', () => {
    render(<App view="leaderboard" />)
    expect(screen.getByText('Leaderboard View')).toBeInTheDocument()
  })

  test('analyses domain and renders result details', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({
        domain: 'example.com',
        name: 'Example',
        riskScore: 55,
        riskLevel: 'medium',
        industry: 'ecommerce',
        source: 'tosdr',
        categories: {
          security: { score: 10 },
          dataSharing: { score: 90 },
        },
        alternatives: [{ domain: 'ethicalshop.com' }],
        clauses: [],
      }),
    })

    render(<App view="analyse" />)

    await user.type(screen.getByPlaceholderText(/search a domain/i), 'example.com')
    await user.click(screen.getByRole('button', { name: 'Analyse' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/analyse',
        expect.objectContaining({
          method: 'POST',
        }),
      ),
    )

    expect(await screen.findByText(/Risk Score: 55\/100/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Example', level: 2 })).toBeInTheDocument()
    expect(screen.getByTestId('radar-graph')).toBeInTheDocument()
  })

  test('shows manual form when API asks for manual input', async () => {
    const user = userEvent.setup()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ requiresManualInput: true }),
    })

    render(<App view="analyse" />)

    await user.type(screen.getByPlaceholderText(/search a domain/i), 'missing.example')
    await user.click(screen.getByRole('button', { name: 'Analyse' }))

    expect(await screen.findByText('Manual Form Modal')).toBeInTheDocument()
  })
})

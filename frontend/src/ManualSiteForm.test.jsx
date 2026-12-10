import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ManualSiteForm from './ManualSiteForm'

describe('ManualSiteForm', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  test('shows validation message when policy text is empty', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()

    render(<ManualSiteForm onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Analyse with Gemini' }))

    expect(screen.getByText(/please paste a policy first/i)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('submits policy and returns analysis data through onClose', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    const responseData = { domain: 'manual-abc123', clauses: [{ category: 'security' }] }

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => responseData,
    })

    render(<ManualSiteForm onClose={onClose} />)

    await user.type(screen.getByPlaceholderText(/paste privacy policy here/i), 'policy text')
    await user.click(screen.getByRole('button', { name: 'Analyse with Gemini' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/analyse',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ domain: 'manual-input', policyText: 'policy text', domainName: '' }),
        }),
      ),
    )

    expect(onClose).toHaveBeenCalledWith(responseData)
  })

  test('shows backend error when request fails', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error'))

    render(<ManualSiteForm onClose={onClose} />)

    await user.type(screen.getByPlaceholderText(/paste privacy policy here/i), 'policy text')
    await user.click(screen.getByRole('button', { name: 'Analyse with Gemini' }))

    expect(await screen.findByText(/analysis failed\. is the backend running\?/i)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

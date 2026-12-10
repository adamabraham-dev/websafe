import { useState } from 'react';
import './ManualSiteForm.css'

function ManualSiteForm({ onClose }) {
    const [domainName, setDomainName] = useState("");
    const [policyText, setPolicyText] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleAnalyse = async () => {
  if (!policyText) {
    setError("Please paste a policy first into the text box.")
    return;
  }

  setLoading(true);
  setError(null);
  try {
    const response = await fetch('/api/analyse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: 'manual-input', policyText, domainName })
    })
    const data = await response.json()
    if (!response.ok || data.error) {
      setError(data.error || 'Analysis failed. Please try again.')
      return
    }
    onClose(data)
  } catch {
    setError('Analysis failed. Is the backend running?')
  } finally {
    setLoading(false);
  }
}

    return (
        <div className="modal-overlay">
            <div className="manual-form-container">
                <div className="form-header">
                    <h3>
                        AI-Powered Policy Analysis
                    </h3>
                    <p>
                        Paste the text from a website's privacy policy below and we'll use Gemini AI to scan it and provide a score.
                    </p>
                </div>

                <input
                    className="domain-input"
                    type="text"
                    value={domainName}
                    onChange={(e) => setDomainName(e.target.value)}
                    placeholder="Domain name (e.g. example.com)"
                />

                <textarea
                    className="policy-textarea"
                    value={policyText}
                    onChange={(e) => setPolicyText(e.target.value)}
                    placeholder="Paste privacy policy here"
                />

                {error && <p className="manual-form-error">{error}</p>}

                <div className="analysis-form-buttons">
                    <button onClick={handleAnalyse} disabled={loading}>
                        {loading ? 'Analysing...' : 'Analyse with Gemini'}
                    </button>
                    <button onClick={() => onClose()} disabled={loading}>
                        Cancel
                    </button>
                </div>


            </div>

        </div>
    )
}

export default ManualSiteForm;
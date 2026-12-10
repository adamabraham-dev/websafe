import React from 'react';
import './AnalysisView.css';

function ClauseCard({ clause }) {
    const { title, summary, riskLevel, source } = clause;
    return (
        <div className={`clause-card source-${source}`}>
            <div className="card-header">
                <span>{riskLevel.toUpperCase()} RISK</span>
                <span>{source === 'tosdr' ? 'Verified' : 'AI Scan'}</span>
            </div>
            <h4>{title}</h4>
            <p>{summary}</p>
        </div>
    );
}

export default function AnalysisView({ result, onReset }) {
    if (!result) return null;

    return (
        <div className="analysis-container">
            <header className="analysis-header">
                <button onClick={onReset} className="back-button">← Back to Search</button>
                <h2>{result.name} Analysis</h2>
                <div className="main-score">
                    Risk Score: <strong>{result.riskScore}/100</strong>
                </div>
            </header>

            <section className="clauses-list">
                {result.clauses.map((item, index) => (
                    <ClauseCard key={index} clause={item} />
                ))}
            </section>
        </div>
    );
}
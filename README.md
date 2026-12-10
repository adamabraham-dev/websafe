# WebSafe

**Find out what a website's privacy policy really means, without reading it.**

WebSafe turns long privacy policies into a risk score out of 100, a breakdown of what's behind it, and some more privacy-friendly alternatives. It was designed with older adults in mind.

Built by a team of six for the Collaborative Project module (COM2042) at the University of Surrey, 2026.

## What it does

- **Scores any site** listed in [ToS;DR](https://tosdr.org), a community project that reviews website terms
- **Reads pasted policies** using Google Gemini, for sites ToS;DR doesn't cover
- **Breaks the score down** into five categories, shown on a radar chart
- **Suggests alternatives** in the same industry with a lower risk score
- **Lets users rate sites**, with a leaderboard that updates live

## How it works

```mermaid
flowchart LR
    User([User]) --> Web[React website]
    Web --> API[Express API]
    API --> Saved{Analysed<br/>before?}
    Saved -- Yes --> Result[Risk score]
    Saved -- No --> Tosdr{In ToS;DR?}
    Tosdr -- Yes --> Score[Scoring]
    Tosdr -- No --> Gemini[User pastes policy,<br/>Gemini reads it]
    Gemini --> Score
    Score --> Result
```

### Scoring

Each point in a policy is rated high (100), medium (50) or low (20) risk. Points are averaged within each category, then combined using weights:

| Category | Weight | What it covers |
|---|---|---|
| Data sharing | 30% | How data is collected, shared or sold |
| Third parties | 25% | Cookies, trackers and ad networks |
| User rights | 20% | Viewing, correcting and deleting your data |
| Transparency | 15% | How clear the policy is, and how changes are announced |
| Security | 10% | How data is protected |

The weights change by industry. For example, security counts for 30% on finance and healthcare sites. A category with no information scores 50.

**Below 40** is low risk, **40 to 69** is medium, and **70 or above** is high.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer. You don't need to set up a database.

1. Download this repository (**Code > Download ZIP**) and extract it.
2. On Windows, double-click `start-windows.bat`. On Mac or Linux, run `npm start` in the folder.

The first run takes a few minutes to download packages, then the site opens at http://localhost:5173.

<details>
<summary><strong>Optional setup: Gemini, sample data and Supabase</strong></summary>

### Gemini key

Without a key, you can analyse any site in ToS;DR. A key adds pasted policies, an explanation for each score, and industry detection, which makes the suggested alternatives relevant.

1. Get a key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `backend/.env.example` and name the copy `backend/.env`.
3. Put your key after `GEMINI_API_KEY=`, then restart WebSafe.

### Sample data

With WebSafe running, run `npm run seed` in a second terminal. It analyses 25 privacy-friendly sites so there are alternatives to suggest.

### Supabase

By default, data is saved in `backend/data/websafe.json`, which is only meant for running on one computer. To use Supabase instead, fill in the Supabase settings in `backend/.env`.

</details>

## Tests

After running WebSafe once, run `npm test` in the main folder. GitHub also runs the tests on every push.

## Built with

| Part | Technology |
|---|---|
| Frontend | React, Vite, Bootstrap, Chart.js |
| Backend | Node.js, Express, Server-Sent Events |
| Data | Supabase, or a local file |
| Privacy data | ToS;DR API |
| AI | Google Gemini |
| Testing | Jest, Vitest, GitHub Actions |

## Team

| Name | Role |
|---|---|
| [Adam Abraham](https://github.com/adamabraham-dev) | Project lead, documentation |
| Daniel D | Backend developer |
| Faris H | Backend developer |
| Tyrese F | Frontend developer |
| Dan K | Frontend developer |
| Bijay G | DevOps, documentation |

The project was developed on the university's GitLab, so this repository doesn't show the team's original commits.

Since the module ended, it has been updated to run without the university's servers, use a current Gemini model, and fix a bug that could score the wrong company.

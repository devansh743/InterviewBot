# InterviewBot

InterviewBot is a full-stack AI-powered interview practice platform designed to help users prepare for technical and behavioral interviews. The application allows candidates to select a company or practice mode, choose a role, answer interview questions across multiple rounds, and receive AI-generated feedback and scoring.

## Features

- Practice interviews for multiple rounds including:
  - Aptitude & Reasoning
  - Technical Round
  - Coding Challenge
  - Communication Skills
  - HR Round
  - Manager Round
- Company and role-based interview setup
- AI-generated responses and scoring using supported LLM providers
- Voice-based interaction support (text-to-speech)
- Secure backend configuration for API keys using environment variables
- Offline/mock mode for demo and local practice when no backend API is configured

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- AI Providers:
  - Google Gemini
  - OpenAI
  - Anthropic
- Environment management: dotenv

## Project Structure

- `ai_interview_platform.html` — main frontend UI
- `app.js` — frontend logic and interview flow
- `server.js` — backend API server for secure AI requests
- `admin.js` — admin-related logic
- `styles.css` — application styling
- `.env` — local environment variables (not committed)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root and add your preferred API keys:

```env
PORT=3000
GEMINI_API_KEY=your_gemini_key
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
PREFERRED_PROVIDER=gemini
PREFERRED_MODEL=gemini-1.5-flash
```

> You can leave API keys blank if you want to use the mock/practice mode.

### 3. Start the application

Run the backend server:

```bash
npm start
```

Then open your browser and visit:

```text
http://localhost:3000
```

## API Endpoints

- `GET /api/config` — checks which providers are configured
- `POST /api/chat` — sends interview conversation data to the selected AI provider
- `POST /api/score` — generates scoring/feedback for interview responses

## Usage Guide

1. Open the application in your browser.
2. Choose a company or select Practice Mode.
3. Pick a role and interview rounds.
4. Begin the interview and respond to questions.
5. Review AI-generated feedback and performance insights.

## Notes

- The frontend can run in a client-side/mock mode when the backend is unavailable.
- For production use, configure API keys securely on the server side rather than exposing them in the client.
- The repository includes a `.gitignore` to exclude local environment files and dependencies.

## License

This project is licensed under the ISC license.


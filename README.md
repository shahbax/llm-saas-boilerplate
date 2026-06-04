# 🏗️ LLM SaaS Boilerplate

> Production-ready starter kit for building AI-powered SaaS applications. Next.js 14 + FastAPI + OpenAI streaming + JWT auth + usage tracking.

## ✨ What's Included

| Feature | Status |
|---------|--------|
| JWT Authentication | ✅ Ready |
| OpenAI Streaming | ✅ Ready |
| Usage Tracking (per user) | ✅ Ready |
| Rate Limiting by plan | ✅ Ready |
| CORS configured | ✅ Ready |
| Supabase integration | 🔧 Plug in your keys |
| Stripe billing | 🔧 Add your keys |
| Email (Resend) | 🔧 Add your keys |

## 🚀 Quick Start

```bash
git clone https://github.com/YOUR_USERNAME/llm-saas-boilerplate

# Backend
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your keys
uvicorn main:app --reload --port 8002

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

**Demo credentials:** demo@example.com / demo123

## 🏗️ Architecture

```
frontend/                    backend/
├── src/app/                 ├── main.py          ← FastAPI app
│   ├── page.jsx (landing)   │   ├── /auth/login  ← JWT auth
│   ├── chat/page.jsx        │   ├── /chat/stream ← SSE streaming
│   └── dashboard/page.jsx   │   └── /usage       ← Usage tracking
└── components/
    ├── ChatWindow.jsx
    └── UsageBar.jsx
```

## 🔑 Environment Variables

```env
# Required
OPENAI_API_KEY=sk-...
JWT_SECRET=your-long-random-secret

# For production (Supabase)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...
```

## 📡 API Endpoints

```
POST /api/auth/login      → { token, user }
GET  /api/auth/me         → { id, email, plan, usage }
POST /api/chat/stream     → SSE stream of tokens
GET  /api/usage           → { used, limit, remaining, plan }
```

## 🎛️ Streaming Example

The frontend consumes server-sent events for real-time token streaming:

```javascript
const res = await fetch("/api/chat/stream", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ messages: [...], system_prompt: "..." }),
});
const reader = res.body.getReader();
// Read tokens as they arrive
```

## 📦 Production Deployment

```bash
# Backend on Railway/Render
railway up

# Frontend on Vercel
vercel --prod
```

## 🔧 Extending This Boilerplate

1. **Add Supabase** — replace in-memory `users_db` with real Supabase queries
2. **Add Stripe** — webhook updates `user.plan` based on subscription events
3. **Add models** — let users pick GPT-4o, Claude 3.5, Gemini
4. **Add system prompts** — let users customize their AI assistant

---

Built by [Rizwan E.](https://www.upwork.com/freelancers/~01ffd5c6cd18671b7b) · Hire me to customize this for your product

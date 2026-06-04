"""
LLM SaaS Boilerplate — FastAPI Backend
Features: JWT auth, OpenAI streaming, usage tracking, rate limiting
"""
import os
import uuid
import time
from datetime import datetime, timedelta
from typing import AsyncGenerator, Optional

from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
import jwt
from openai import AsyncOpenAI

app = FastAPI(title="LLM SaaS Boilerplate", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SECRET_KEY = os.getenv("JWT_SECRET", "change-this-in-production")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
client = AsyncOpenAI(api_key=OPENAI_API_KEY)
security = HTTPBearer()

# In-memory stores (replace with Supabase in production)
users_db: dict = {
    "demo@example.com": {
        "id": "usr_demo",
        "email": "demo@example.com",
        "password_hash": "demo123",  # Never store plain text — use bcrypt in production
        "plan": "pro",
        "monthly_limit": 100,
        "usage": 0
    }
}
usage_log: list = []


# ─── Auth ────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: str
    password: str


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.utcnow() + timedelta(days=7)
    }
    return jwt.encode(payload, SECRET_KEY, algorithm="HS256")


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=["HS256"])
        email = payload.get("email")
        user = users_db.get(email)
        if not user:
            raise HTTPException(401, "User not found.")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired.")
    except Exception:
        raise HTTPException(401, "Invalid token.")


@app.post("/api/auth/login")
async def login(request: LoginRequest):
    user = users_db.get(request.email)
    if not user or user["password_hash"] != request.password:
        raise HTTPException(401, "Invalid email or password.")
    token = create_token(user["id"], user["email"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "plan": user["plan"]}}


@app.get("/api/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"id": user["id"], "email": user["email"], "plan": user["plan"], "usage": user["usage"], "limit": user["monthly_limit"]}


# ─── Chat (streaming) ─────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    messages: list
    model: str = "gpt-4o-mini"
    system_prompt: str = "You are a helpful AI assistant."


async def stream_openai(messages: list, system_prompt: str, model: str) -> AsyncGenerator[str, None]:
    full_messages = [{"role": "system", "content": system_prompt}] + messages
    try:
        stream = await client.chat.completions.create(
            model=model,
            messages=full_messages,
            stream=True,
            max_tokens=2000
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield f"data: {delta.content}\n\n"
        yield "data: [DONE]\n\n"
    except Exception as e:
        yield f"data: [ERROR] {str(e)}\n\n"


@app.post("/api/chat/stream")
async def chat_stream(request: ChatRequest, user: dict = Depends(get_current_user)):
    if user["usage"] >= user["monthly_limit"]:
        raise HTTPException(429, f"Monthly limit of {user['monthly_limit']} requests reached. Please upgrade your plan.")

    # Track usage
    user["usage"] += 1
    usage_log.append({
        "user_id": user["id"],
        "timestamp": datetime.utcnow().isoformat(),
        "model": request.model,
        "message_count": len(request.messages)
    })

    return StreamingResponse(
        stream_openai(request.messages, request.system_prompt, request.model),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Usage-Remaining": str(user["monthly_limit"] - user["usage"])
        }
    )


# ─── Usage & Admin ────────────────────────────────────────────────────────────

@app.get("/api/usage")
async def get_usage(user: dict = Depends(get_current_user)):
    return {
        "used": user["usage"],
        "limit": user["monthly_limit"],
        "remaining": user["monthly_limit"] - user["usage"],
        "plan": user["plan"],
        "reset_date": (datetime.utcnow().replace(day=1) + timedelta(days=32)).replace(day=1).date().isoformat()
    }


@app.get("/api/health")
async def health():
    return {"status": "ok", "timestamp": datetime.utcnow().isoformat()}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)

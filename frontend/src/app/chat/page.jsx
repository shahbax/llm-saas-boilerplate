"use client";
import { useState, useRef, useEffect } from "react";

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [usage, setUsage] = useState(null);
  const [token] = useState(() => typeof window !== "undefined" ? localStorage.getItem("token") : null);
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (token) fetchUsage();
  }, [token]);

  const fetchUsage = async () => {
    try {
      const res = await fetch("http://localhost:8002/api/usage", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setUsage(data);
    } catch {}
  };

  const sendMessage = async () => {
    if (!input.trim() || streaming) return;
    const userMessage = { role: "user", content: input.trim() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setStreaming(true);

    const assistantMsg = { role: "assistant", content: "" };
    setMessages([...updatedMessages, assistantMsg]);

    abortRef.current = new AbortController();

    try {
      const res = await fetch("http://localhost:8002/api/chat/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: updatedMessages,
          system_prompt: "You are a helpful AI assistant.",
        }),
        signal: abortRef.current.signal,
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") break;
            if (!data.startsWith("[ERROR]")) {
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  content: updated[updated.length - 1].content + data,
                };
                return updated;
              });
            }
          }
        }
      }
      fetchUsage();
    } catch (e) {
      if (e.name !== "AbortError") {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1].content = "Error: Failed to get response.";
          return updated;
        });
      }
    }
    setStreaming(false);
  };

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-black rounded-lg flex items-center justify-center text-white text-xs font-bold">AI</div>
          <span className="font-semibold text-sm">LLM SaaS Boilerplate</span>
        </div>
        {usage && (
          <div className="text-xs text-gray-500">
            {usage.used}/{usage.limit} requests used ·{" "}
            <span className="text-gray-800 font-medium">{usage.plan} plan</span>
          </div>
        )}
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 max-w-3xl mx-auto w-full">
        {messages.length === 0 && (
          <div className="text-center py-20">
            <div className="w-12 h-12 bg-black rounded-2xl flex items-center justify-center text-white text-xl font-bold mx-auto mb-4">AI</div>
            <h2 className="text-xl font-semibold mb-2">LLM SaaS Boilerplate</h2>
            <p className="text-gray-500 text-sm">Next.js + FastAPI + OpenAI streaming. Ready to customize.</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
            <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${msg.role === "user" ? "bg-blue-600 text-white" : "bg-black text-white"}`}>
              {msg.role === "user" ? "U" : "AI"}
            </div>
            <div className={`max-w-xl text-sm leading-relaxed ${msg.role === "user" ? "bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-3" : "text-gray-800"}`}>
              {msg.content}
              {streaming && i === messages.length - 1 && msg.role === "assistant" && (
                <span className="inline-block w-1.5 h-4 bg-gray-400 ml-0.5 animate-pulse rounded-sm" />
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 px-6 py-4 max-w-3xl mx-auto w-full">
        <div className="flex gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
            placeholder="Send a message..."
            disabled={streaming}
            className="flex-1 border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-black disabled:bg-gray-50"
          />
          {streaming ? (
            <button onClick={() => abortRef.current?.abort()} className="bg-red-500 hover:bg-red-600 text-white rounded-xl px-4 py-3 text-sm transition-colors">
              Stop
            </button>
          ) : (
            <button onClick={sendMessage} disabled={!input.trim()} className="bg-black hover:bg-gray-800 disabled:bg-gray-300 text-white rounded-xl px-4 py-3 text-sm transition-colors">
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

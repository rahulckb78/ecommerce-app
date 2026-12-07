import { useEffect, useRef, useState } from 'react'

const SUPPORT_EMAIL = 'support@playwright-app.example'
const GREETING = 'Hi! Ask me anything about shopping with us: orders, shipping, returns, payments and more.'

export default function SupportChat() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([{ role: 'assistant', text: GREETING }])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [sessionId, setSessionId] = useState(null)
  const listRef = useRef(null)

  // Keep the newest message in view.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, sending, open])

  const send = async (e) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || sending) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text }])
    setSending(true)
    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
      setSessionId(data.sessionId)
      setMessages((m) => [...m, { role: 'assistant', text: data.reply, unknown: data.reply === 'I do not know' }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: err.message, error: true }])
    } finally {
      setSending(false)
    }
  }

  if (!open) {
    return (
      <button className="chat-launcher btn btn-primary" onClick={() => setOpen(true)} aria-label="Open help chat">
        Help
      </button>
    )
  }

  return (
    <section className="chat-panel" aria-label="Help chat">
      <header className="chat-header">
        <span>Customer support</span>
        <button className="chat-close" onClick={() => setOpen(false)} aria-label="Close help chat">
          ×
        </button>
      </header>
      <div className="chat-messages" ref={listRef} aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg chat-msg-${m.role}${m.error ? ' chat-msg-error' : ''}`}>
            {m.text}
            {m.unknown && (
              <div className="chat-hint">
                For more help, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
              </div>
            )}
          </div>
        ))}
        {sending && <div className="chat-msg chat-msg-assistant chat-typing">Searching our FAQ…</div>}
      </div>
      <form className="chat-form" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your question…"
          maxLength={1000}
          aria-label="Your question"
          autoFocus
        />
        <button className="btn btn-primary btn-small" disabled={sending || !input.trim()}>
          Send
        </button>
      </form>
    </section>
  )
}

import { Router } from 'express'
import { askSupport } from '../support/agent.js'

export const supportRouter = Router()

const MAX_LENGTH = 1000

// POST /api/support/chat  { message, sessionId? } -> { reply, sessionId }
supportRouter.post('/', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined

  if (!message) return res.status(400).json({ error: 'Message is required' })
  if (message.length > MAX_LENGTH) {
    return res.status(400).json({ error: `Message must be ${MAX_LENGTH} characters or fewer` })
  }

  try {
    res.json(await askSupport(message, sessionId))
  } catch (err) {
    console.error('Support chat failed:', err)
    res.status(503).json({ error: 'Support chat is unavailable right now. Please email support@playwright-app.example.' })
  }
})

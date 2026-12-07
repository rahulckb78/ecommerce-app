// Runs the shop's customer-support agent through the Claude Agent SDK.
// LOCAL USE ONLY: it drives the Claude Code CLI installed on this machine, signed in
// with the developer's own Claude account. Before anyone else can reach the chat,
// switch to an ANTHROPIC_API_KEY and restrict file access (canUseTool + a trimmed env).
import { query } from '@anthropic-ai/claude-agent-sdk'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
const faqDir = join(dir, 'faq')

// The agent's instructions are the body of the .md file (frontmatter stripped).
const agentPrompt = readFileSync(join(dir, 'customer-support-agent.md'), 'utf8')
  .replace(/^---[\s\S]*?---\s*/, '')

const claudePath = process.env.CLAUDE_CODE_PATH || join(homedir(), '.local', 'bin', 'claude')

export async function askSupport(question, sessionId) {
  for await (const message of query({
    prompt: question,
    options: {
      pathToClaudeCodeExecutable: claudePath,
      systemPrompt: agentPrompt,
      tools: ['Read', 'Grep', 'Glob'], // read-only: no shell, no edits, no web
      allowedTools: ['Read', 'Grep', 'Glob'],
      cwd: faqDir,
      settingSources: [], // don't load CLAUDE.md, hooks or the developer's settings
      maxTurns: 8,
      ...(sessionId ? { resume: sessionId } : {}),
    },
  })) {
    if (message.type === 'result') {
      if (message.subtype === 'success') {
        return { reply: message.result.trim(), sessionId: message.session_id }
      }
      throw new Error(`Support agent stopped: ${message.subtype}`)
    }
  }
  throw new Error('Support agent returned no result')
}

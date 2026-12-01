/**
 * The model interface the agent loop talks to, plus the Groq implementation.
 * Tests use a fake ModelClient that returns scripted tool calls.
 */
export interface ToolCall {
  id: string
  name: string
  arguments: string
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }> }
  | { role: 'tool'; tool_call_id: string; content: string }

export interface ToolSpec {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ChatRequest {
  messages: ChatMessage[]
  tools?: ToolSpec[]
  maxTokens: number
  /** Ask for JSON matching this schema (Smart Intake). */
  jsonSchema?: { name: string; schema: Record<string, unknown> }
}

export interface ChatResponse {
  content: string
  toolCalls: ToolCall[]
  totalTokens: number
}

export interface ModelClient {
  chat(req: ChatRequest): Promise<ChatResponse>
}

/** Groq said "slow down" (429) — the caller falls back to non-AI answers. */
export class RateLimitError extends Error {}
export class ModelError extends Error {}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

interface GroqOptions {
  apiKey: string
  model: string
  /** gpt-oss reasoning depth; "low" keeps token use down. */
  reasoningEffort?: 'low' | 'medium'
  fetchImpl?: typeof fetch
}

export function groqClient(opts: GroqOptions): ModelClient {
  const doFetch = opts.fetchImpl ?? fetch
  let sendReasoning = Boolean(opts.reasoningEffort)
  let useJsonSchema = true

  async function call(req: ChatRequest, toolRetried = false): Promise<ChatResponse> {
    const body: Record<string, unknown> = {
      model: opts.model,
      messages: req.messages,
      max_completion_tokens: req.maxTokens,
      temperature: 0.2,
    }
    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({ type: 'function', function: t }))
      body.tool_choice = 'auto'
    }
    if (sendReasoning) body.reasoning_effort = opts.reasoningEffort
    if (req.jsonSchema) {
      body.response_format = useJsonSchema
        ? { type: 'json_schema', json_schema: { name: req.jsonSchema.name, schema: req.jsonSchema.schema } }
        : { type: 'json_object' }
    }

    const res = await doFetch(GROQ_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${opts.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.status === 429) throw new RateLimitError('The AI provider is busy (rate limit).')
    const text = await res.text()
    if (!res.ok) {
      // Retry once without optional features some models don't accept.
      if (res.status === 400 && sendReasoning && /reasoning_effort/i.test(text)) {
        sendReasoning = false
        return call(req, toolRetried)
      }
      // The model sent tool arguments Groq couldn't validate. Sampling again usually fixes it.
      if (res.status === 400 && !toolRetried && /tool_use_failed/i.test(text)) {
        return call(req, true)
      }
      if (res.status === 400 && req.jsonSchema && useJsonSchema && /response_format|json_schema/i.test(text)) {
        useJsonSchema = false
        return call(req, toolRetried)
      }
      throw new ModelError(`AI provider error ${res.status}`)
    }
    const json = JSON.parse(text) as {
      choices?: Array<{ message?: { content?: string | null; tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> } }>
      usage?: { total_tokens?: number }
    }
    const msg = json.choices?.[0]?.message
    return {
      content: msg?.content ?? '',
      toolCalls: (msg?.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, arguments: c.function.arguments ?? '{}' })),
      totalTokens: json.usage?.total_tokens ?? 0,
    }
  }

  return { chat: call }
}

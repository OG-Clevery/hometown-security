// Default protected and AI domains.
// Canonical spec: docs/specs/data_models.md (Config Model).
// Runtime config in chrome.storage.local may override these.

// AI / LLM input surfaces where accidental secret pastes happen. Curated
// allowlist by design — global paste interception is a non-goal per
// .claude/rules/extension.md. Add an entry only when (a) a real user
// surface exists at that host and (b) it's a primary LLM chat input.
//
// chatgpt.com — OpenAI's primary URL since the 2024 migration from
// chat.openai.com (which is kept here as a redirect-era safety net).
// copilot.microsoft.com — Microsoft Copilot, common in enterprise use.
// aistudio.google.com — Google AI Studio, the developer-facing Gemini surface.
export const AI_DOMAINS = [
  'chatgpt.com',
  'chat.openai.com',
  'claude.ai',
  'gemini.google.com',
  'aistudio.google.com',
  'copilot.microsoft.com',
  'perplexity.ai',
  'notion.so'
] as const

export const PROTECTED_DOMAINS = [
  'stripe.com',
  'quickbooks.intuit.com',
  'mail.google.com',
  'outlook.office.com',
  'salesforce.com'
] as const

export type AiDomain = (typeof AI_DOMAINS)[number]
export type ProtectedDomain = (typeof PROTECTED_DOMAINS)[number]

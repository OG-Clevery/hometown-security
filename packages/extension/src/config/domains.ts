// Default protected and AI domains.
// Canonical spec: docs/specs/data_models.md (Config Model).
// Runtime config in chrome.storage.local may override these.

export const AI_DOMAINS = [
  'chat.openai.com',
  'claude.ai',
  'gemini.google.com',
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

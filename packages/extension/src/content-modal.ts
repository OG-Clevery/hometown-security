// Shadow DOM modal for the Clipboard Sieve. CSP-safe (no inline scripts,
// no external assets, all styles inline within the shadow root). The host
// uses a closed shadow root for page-script isolation.

export type ModalChoice = 'continue' | 'sanitize' | 'trust'

export type ModalOpts = {
  text: string
  matchedIds: string[]
  hostname: string
}

const API_KEY_IDS = new Set([
  'anthropic-api-key',
  'openai-project-key',
  'openai-legacy-key',
  'openrouter-api-key',
  'aws-access-key',
  'aws-secret',
  'github-token',
  'stripe-live-key',
  'jwt',
  'generic-secret-assignment'
])

const PII_IDS = new Set(['us-ssn', 'credit-card', 'us-routing'])

function tipFor(matchedIds: string[]): string {
  for (const id of matchedIds) {
    if (API_KEY_IDS.has(id))
      return 'Tip: Reference keys via .env files — never paste them into web prompts.'
    if (PII_IDS.has(id))
      return 'Tip: Use mock data when sharing schemas or examples with AI tools.'
    if (id === 'bulk-email')
      return 'Tip: Share field names and structure, not real contact data.'
  }
  return ''
}

// Returns a truncated, redacted preview of the first sensitive token found.
function previewFor(text: string, matchedIds: string[]): string {
  const PREVIEW_PATTERNS: Array<{ id: string; re: RegExp }> = [
    { id: 'anthropic-api-key', re: /sk-ant-[a-zA-Z0-9_-]{4}/g },
    { id: 'openai-project-key', re: /sk-proj-[a-zA-Z0-9_-]{4}/g },
    { id: 'openai-legacy-key', re: /sk-[a-zA-Z0-9]{4}/g },
    { id: 'openrouter-api-key', re: /sk-or-[a-zA-Z0-9_-]{4}/g },
    { id: 'stripe-live-key', re: /sk_live_[a-zA-Z0-9]{4}/g },
    { id: 'aws-access-key', re: /AKIA[0-9A-Z]{4}/g },
    { id: 'github-token', re: /gh[pousr]_[a-zA-Z0-9]{4}/g },
    { id: 'jwt', re: /eyJ[a-zA-Z0-9_-]{4}/g },
    { id: 'us-ssn', re: /\d{3}-\d{2}/g },
    { id: 'credit-card', re: /\d{4}/g },
  ]

  for (const id of matchedIds) {
    const entry = PREVIEW_PATTERNS.find((p) => p.id === id)
    if (!entry) continue
    const m = entry.re.exec(text)
    if (m) return m[0] + '…****'
  }
  return ''
}

export function showSieveModal(opts: ModalOpts): Promise<ModalChoice> {
  return new Promise((resolve) => {
    const tip = tipFor(opts.matchedIds)
    const preview = previewFor(opts.text, opts.matchedIds)

    const host = document.createElement('div')
    host.setAttribute('data-hometown-security-modal', '')
    host.style.all = 'initial'
    host.style.position = 'fixed'
    host.style.zIndex = '2147483647'
    host.style.inset = '0'

    const shadow = host.attachShadow({ mode: 'closed' })
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        }
        .modal {
          background: #0a0a0a;
          color: #ffffff;
          border: 1px solid #2a2a2a;
          border-radius: 8px;
          padding: 24px;
          max-width: 420px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
        }
        h2 {
          margin: 0 0 8px;
          font-size: 16px;
          font-weight: 600;
          letter-spacing: -0.01em;
        }
        p {
          margin: 0 0 12px;
          color: #aaa;
          font-size: 13px;
          line-height: 1.4;
        }
        .preview {
          display: inline-block;
          background: #1a1a1a;
          border: 1px solid #333;
          border-radius: 4px;
          padding: 3px 7px;
          font-family: 'SF Mono', 'Fira Code', monospace;
          font-size: 12px;
          color: #ff8c69;
          margin-bottom: 12px;
          letter-spacing: 0.02em;
        }
        .tip {
          margin: 0 0 16px;
          color: #666;
          font-size: 12px;
          line-height: 1.4;
        }
        .actions {
          display: flex;
          gap: 8px;
          justify-content: flex-end;
        }
        button {
          padding: 8px 16px;
          border-radius: 6px;
          border: none;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          font-family: inherit;
        }
        .primary {
          background: #2a6df4;
          color: #ffffff;
        }
        .secondary {
          background: transparent;
          color: #aaa;
          border: 1px solid #2a2a2a;
        }
        .trust-link {
          display: block;
          margin-top: 12px;
          background: transparent;
          border: none;
          color: #555;
          font-size: 11px;
          cursor: pointer;
          padding: 0;
          text-align: left;
          font-family: inherit;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .trust-link:hover { color: #888; }
        button:focus { outline: 2px solid #2a6df4; outline-offset: 2px; }
      </style>
      <div class="overlay" role="dialog" aria-modal="true">
        <div class="modal">
          <h2>Heads up — sensitive data detected</h2>
          ${preview ? `<code class="preview">${preview}</code>` : ''}
          ${tip ? `<p class="tip">${tip}</p>` : '<p>Sanitize to redact secrets, or allow this paste as-is.</p>'}
          <div class="actions">
            <button class="secondary" data-action="continue">Allow Once</button>
            <button class="primary" data-action="sanitize">Sanitize &amp; Paste</button>
          </div>
          <button class="trust-link" data-action="trust">Trust ${opts.hostname} — never warn here again</button>
        </div>
      </div>
    `

    const close = (choice: ModalChoice): void => {
      host.remove()
      document.removeEventListener('keydown', onKey)
      resolve(choice)
    }

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close('continue')
      if (e.key === 'Enter') close('sanitize')
    }

    shadow
      .querySelector<HTMLButtonElement>('[data-action="continue"]')
      ?.addEventListener('click', () => close('continue'))
    shadow
      .querySelector<HTMLButtonElement>('[data-action="sanitize"]')
      ?.addEventListener('click', () => close('sanitize'))
    shadow
      .querySelector<HTMLButtonElement>('[data-action="trust"]')
      ?.addEventListener('click', () => close('trust'))
    document.addEventListener('keydown', onKey)

    document.body.appendChild(host)

    requestAnimationFrame(() => {
      shadow
        .querySelector<HTMLButtonElement>('[data-action="sanitize"]')
        ?.focus()
    })
  })
}

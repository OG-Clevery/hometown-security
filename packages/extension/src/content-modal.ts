// Shadow DOM modal for the Clipboard Sanitizer. CSP-safe (no inline scripts,
// no external assets, all styles inline within the shadow root). Open mode
// keeps the root inspectable for E2E tests; closed mode doesn't add a real
// security boundary because the host page can already see/remove the host node.

import type { Preview } from './heuristics/preview'

export type ModalChoice = 'sanitize' | 'allow' | 'trust'

export type ModalOptions = {
  hostname: string
  preview: Preview | null
}

export function showSanitizerModal(opts: ModalOptions): Promise<ModalChoice> {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    host.setAttribute('data-hometown-security-modal', '')
    host.style.all = 'initial'
    host.style.position = 'fixed'
    host.style.zIndex = '2147483647'
    host.style.inset = '0'

    const shadow = host.attachShadow({ mode: 'open' })

    const previewBlock = opts.preview
      ? `
        <div class="preview" role="status" aria-label="detected secret preview">
          <span class="preview-kind">${escapeHtml(opts.preview.kind)}</span>
          <code class="preview-token">${escapeHtml(opts.preview.masked)}</code>
        </div>
      `
      : ''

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
          width: 460px;
          max-width: 92vw;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
        }
        h2 {
          margin: 0 0 8px;
          font-size: 16px;
          font-weight: 600;
          letter-spacing: -0.01em;
        }
        .tip {
          margin: 0 0 12px;
          color: #aaa;
          font-size: 13px;
          line-height: 1.45;
        }
        .preview {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin: 0 0 16px;
          padding: 10px 12px;
          background: #141414;
          border: 1px solid #2a2a2a;
          border-radius: 6px;
        }
        .preview-kind {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #888;
        }
        .preview-token {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 13px;
          color: #ffffff;
          word-break: break-all;
        }
        .actions {
          display: flex;
          gap: 8px;
          justify-content: flex-end;
          margin-bottom: 12px;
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
        button:focus { outline: 2px solid #2a6df4; outline-offset: 2px; }
        .trust-link {
          display: block;
          margin: 0;
          padding: 6px 0 0;
          background: none;
          border: none;
          border-top: 1px solid #1f1f1f;
          color: #6a8fd6;
          font-size: 12px;
          text-align: left;
          cursor: pointer;
          width: 100%;
        }
        .trust-link:hover { color: #8eaee6; }
      </style>
      <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="hts-title">
        <div class="modal">
          <h2 id="hts-title">This paste may contain secrets</h2>
          <p class="tip">Paste as-is, or remove sensitive data first. Remove replaces detected secrets with redacted markers; the rest of your message is preserved.</p>
          ${previewBlock}
          <div class="actions">
            <button class="secondary" data-action="sanitize">Remove sensitive data &amp; paste</button>
            <button class="primary" data-action="allow">Paste anyway</button>
          </div>
          <button class="trust-link" data-action="trust">Trust ${escapeHtml(opts.hostname)} — never warn here again</button>
        </div>
      </div>
    `

    const close = (choice: ModalChoice): void => {
      host.remove()
      document.removeEventListener('keydown', onKey, true)
      resolve(choice)
    }

    // CLAUDE.md §9 friction-minimization: "Paste anyway" is the default action.
    // Enter (primary) and Escape (escape hatch) both resolve to 'allow' so the
    // low-friction path requires no decision when the user is confident.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        close('allow')
      }
    }

    shadow
      .querySelector<HTMLButtonElement>('[data-action="sanitize"]')
      ?.addEventListener('click', () => close('sanitize'))
    shadow
      .querySelector<HTMLButtonElement>('[data-action="allow"]')
      ?.addEventListener('click', () => close('allow'))
    shadow
      .querySelector<HTMLButtonElement>('[data-action="trust"]')
      ?.addEventListener('click', () => close('trust'))
    document.addEventListener('keydown', onKey, true)

    document.body.appendChild(host)

    requestAnimationFrame(() => {
      shadow
        .querySelector<HTMLButtonElement>('[data-action="allow"]')
        ?.focus()
    })
  })
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

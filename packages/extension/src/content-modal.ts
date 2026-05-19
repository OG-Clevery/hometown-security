// Shadow DOM modal for the Clipboard Sieve. CSP-safe (no inline scripts,
// no external assets, all styles inline within the shadow root). The host
// uses a closed shadow root for page-script isolation.

export type ModalChoice = 'continue' | 'sanitize'

export function showSieveModal(): Promise<ModalChoice> {
  return new Promise((resolve) => {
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
          margin: 0 0 16px;
          color: #aaa;
          font-size: 13px;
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
        button:focus { outline: 2px solid #2a6df4; outline-offset: 2px; }
      </style>
      <div class="overlay" role="dialog" aria-modal="true">
        <div class="modal">
          <h2>Heads up — this paste may contain sensitive data</h2>
          <p>Continue to paste as-is, or sanitize to redact secrets first.</p>
          <div class="actions">
            <button class="secondary" data-action="sanitize">Sanitize &amp; Paste</button>
            <button class="primary" data-action="continue">Continue Paste</button>
          </div>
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
      if (e.key === 'Enter') close('continue')
    }

    shadow
      .querySelector<HTMLButtonElement>('[data-action="continue"]')
      ?.addEventListener('click', () => close('continue'))
    shadow
      .querySelector<HTMLButtonElement>('[data-action="sanitize"]')
      ?.addEventListener('click', () => close('sanitize'))
    document.addEventListener('keydown', onKey)

    document.body.appendChild(host)

    requestAnimationFrame(() => {
      shadow
        .querySelector<HTMLButtonElement>('[data-action="continue"]')
        ?.focus()
    })
  })
}

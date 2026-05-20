// HomeTown Security — popup UI.
// Renders: primary toggle, trusted-domains list with × removal, and the
// Session Anchor anomaly card.
// Spec: docs/specs/mvp_features.md §Premium Workspace UI, CLAUDE.md §8.

import { storage } from '../storage/storage'

const toggle = document.getElementById('enabled-toggle') as HTMLInputElement
const toggleSub = document.getElementById('toggle-sub') as HTMLElement
const status = document.getElementById('status') as HTMLElement
const anomalySection = document.getElementById('anomaly-section') as HTMLElement
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement
const reverifyBtn = document.getElementById('reverify-btn') as HTMLButtonElement
const trustedSection = document.getElementById('trusted-section') as HTMLElement
const trustedList = document.getElementById('trusted-list') as HTMLUListElement
const watchedInput = document.getElementById('watched-input') as HTMLInputElement
const watchedAddBtn = document.getElementById('watched-add-btn') as HTMLButtonElement
const watchedList = document.getElementById('watched-list') as HTMLUListElement
const watchedError = document.getElementById('watched-error') as HTMLParagraphElement

function setStatus(text: string, kind: 'idle' | 'active' | 'alert'): void {
  status.textContent = text
  status.classList.remove('active', 'alert')
  if (kind === 'active') status.classList.add('active')
  if (kind === 'alert') status.classList.add('alert')
}

function setToggleSub(enabled: boolean): void {
  toggleSub.textContent = enabled
    ? 'Active on protected domains'
    : 'Paused — no monitoring'
}

function renderTrustedDomains(domains: string[]): void {
  trustedList.replaceChildren()
  if (domains.length === 0) {
    trustedSection.hidden = true
    return
  }
  trustedSection.hidden = false
  for (const host of domains) {
    const li = document.createElement('li')
    const label = document.createElement('span')
    label.textContent = host
    label.className = 'trusted-host'
    const remove = document.createElement('button')
    remove.className = 'trusted-remove'
    remove.setAttribute('aria-label', `Remove ${host}`)
    remove.textContent = '×'
    remove.addEventListener('click', async () => {
      await storage.removeTrustedDomain(host)
      await render()
    })
    li.append(label, remove)
    trustedList.append(li)
  }
}

// Hostname validation: lowercase labels separated by dots; each label
// 1–63 chars of [a-z0-9-] with no leading/trailing hyphen. At least one
// dot (so single-word "localhost" doesn't sneak in as an AI host). Total
// length ≤ 253 per DNS spec.
const HOSTNAME_RE =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/

function showWatchedError(message: string): void {
  watchedError.textContent = message
  watchedError.hidden = false
}

function clearWatchedError(): void {
  watchedError.textContent = ''
  watchedError.hidden = true
}

function renderWatchedDomains(
  watched: string[],
  builtIn: ReadonlyArray<string>
): void {
  watchedList.replaceChildren()
  if (watched.length === 0) return
  for (const host of watched) {
    const li = document.createElement('li')
    const label = document.createElement('span')
    label.textContent = host
    label.className = 'watched-host'
    const remove = document.createElement('button')
    remove.className = 'watched-remove'
    remove.setAttribute('aria-label', `Stop watching ${host}`)
    remove.textContent = '×'
    remove.addEventListener('click', async () => {
      await storage.removeUserWatchedDomain(host)
      // Revoke the per-host permission grant so the trust contract stays
      // tight — leftover host permissions are an .claude/rules/extension.md
      // violation. Failure is non-fatal (the grant just stays until Chrome's
      // own permissions UI removes it).
      try {
        await chrome.permissions.remove({ origins: [`https://${host}/*`] })
      } catch {
        /* non-fatal */
      }
      await render()
    })
    li.append(label, remove)
    watchedList.append(li)
  }
  // Hint that built-in domains are also covered so the user understands
  // the watched list is purely additive.
  void builtIn
}

async function handleWatchedAdd(): Promise<void> {
  clearWatchedError()
  const host = watchedInput.value.trim().toLowerCase()
  if (!host) return

  if (!HOSTNAME_RE.test(host)) {
    showWatchedError('Enter a valid hostname (e.g. chat.mistral.ai)')
    return
  }

  const cfg = await storage.getConfig()
  if (cfg.aiDomains.includes(host)) {
    showWatchedError('Already watched by default')
    return
  }
  if (cfg.userWatchedDomains.includes(host)) {
    showWatchedError('Already in your watched list')
    return
  }

  // Native Chrome per-host permission prompt. On approval Chrome adds the
  // host to the extension's granted permissions; the background worker
  // sees the storage change and registers the content script. On denial
  // we leave storage and permissions untouched.
  let granted = false
  try {
    granted = await chrome.permissions.request({
      origins: [`https://${host}/*`]
    })
  } catch {
    granted = false
  }
  if (!granted) {
    showWatchedError('Permission not granted; nothing changed')
    return
  }

  await storage.addUserWatchedDomain(host)
  watchedInput.value = ''
  await render()
}

async function render(): Promise<void> {
  const config = await storage.getConfig()
  toggle.checked = config.enabled
  setToggleSub(config.enabled)

  renderTrustedDomains(config.trustedDomains)
  renderWatchedDomains(config.userWatchedDomains, config.aiDomains)

  const anomaly = await storage.getAnomaly()
  if (anomaly && anomaly.severity === 'stable-mismatch') {
    anomalySection.hidden = false
    setStatus('Anomaly', 'alert')
    return
  }
  anomalySection.hidden = true
  setStatus(config.enabled ? 'Active' : 'Paused', config.enabled ? 'active' : 'idle')
}

toggle.addEventListener('change', async () => {
  await storage.updateConfig({ enabled: toggle.checked })
  await render()
})

continueBtn.addEventListener('click', async () => {
  await storage.clearFingerprint()
  await storage.clearAnomaly()
  await chrome.action.setBadgeText({ text: '' })
  await render()
})

reverifyBtn.addEventListener('click', async () => {
  await storage.clearAnomaly()
  await chrome.action.setBadgeText({ text: '' })
  await render()
})

watchedAddBtn.addEventListener('click', () => {
  void handleWatchedAdd()
})

watchedInput.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    void handleWatchedAdd()
  }
})

watchedInput.addEventListener('input', () => {
  if (watchedError.textContent) clearWatchedError()
})

void render()

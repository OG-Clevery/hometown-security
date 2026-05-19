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

async function render(): Promise<void> {
  const config = await storage.getConfig()
  toggle.checked = config.enabled
  setToggleSub(config.enabled)

  renderTrustedDomains(config.trustedDomains)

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

void render()

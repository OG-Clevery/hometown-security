// HomeTown Security — popup UI.
// Single primary toggle + conditional anomaly, shadow mode, and trusted domains sections.
// Spec: docs/specs/mvp_features.md §Premium Workspace UI, CLAUDE.md §8.

import { storage } from '../storage/storage'

const toggle = document.getElementById('enabled-toggle') as HTMLInputElement
const toggleSub = document.getElementById('toggle-sub') as HTMLElement
const status = document.getElementById('status') as HTMLElement
const anomalySection = document.getElementById('anomaly-section') as HTMLElement
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement
const reverifyBtn = document.getElementById('reverify-btn') as HTMLButtonElement
const shadowSection = document.getElementById('shadow-section') as HTMLElement
const shadowCount = document.getElementById('shadow-count') as HTMLElement
const activateBtn = document.getElementById('activate-btn') as HTMLButtonElement
const trustedSection = document.getElementById('trusted-section') as HTMLElement
const trustedList = document.getElementById('trusted-list') as HTMLElement

function setStatus(text: string, kind: 'idle' | 'active' | 'alert' | 'learning'): void {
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
  if (domains.length === 0) {
    trustedSection.hidden = true
    return
  }
  trustedSection.hidden = false
  trustedList.innerHTML = ''
  for (const domain of domains) {
    const li = document.createElement('li')
    const span = document.createElement('span')
    span.textContent = domain
    const btn = document.createElement('button')
    btn.className = 'remove-btn'
    btn.textContent = '×'
    btn.title = `Remove ${domain}`
    btn.addEventListener('click', async () => {
      await storage.removeTrustedDomain(domain)
      await render()
    })
    li.appendChild(span)
    li.appendChild(btn)
    trustedList.appendChild(li)
  }
}

async function render(): Promise<void> {
  const [config, shadow, anomaly] = await Promise.all([
    storage.getConfig(),
    storage.getShadowMode(),
    storage.getAnomaly()
  ])

  toggle.checked = config.enabled
  setToggleSub(config.enabled)

  const shadowIsActive = shadow !== null && shadow.active && shadow.expiresAt > Date.now()

  if (shadowIsActive) {
    shadowSection.hidden = false
    const count = shadow.nearMissCount
    shadowCount.textContent =
      count === 0
        ? 'Watching for risky pastes before activating protection.'
        : `${count} potential data leak${count === 1 ? '' : 's'} observed so far.`
    setStatus('Learning', 'learning')
  } else {
    shadowSection.hidden = true
  }

  if (anomaly && anomaly.severity === 'stable-mismatch') {
    anomalySection.hidden = false
    setStatus('Anomaly', 'alert')
  } else {
    anomalySection.hidden = true
    if (!shadowIsActive) {
      setStatus(config.enabled ? 'Active' : 'Paused', config.enabled ? 'active' : 'idle')
    }
  }

  renderTrustedDomains(config.trustedDomains)
}

toggle.addEventListener('change', async () => {
  await storage.updateConfig({ enabled: toggle.checked })
  setToggleSub(toggle.checked)
  if (anomalySection.hidden) {
    setStatus(toggle.checked ? 'Active' : 'Paused', toggle.checked ? 'active' : 'idle')
  }
})

activateBtn.addEventListener('click', async () => {
  await storage.deactivateShadowMode()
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

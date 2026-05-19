// HomeTown Security — popup UI.
// Renders: Learning Mode banner (while shadow mode active), primary toggle,
// trusted-domains list with × removal, and the Session Anchor anomaly card.
// Spec: docs/specs/mvp_features.md §Premium Workspace UI, CLAUDE.md §8.

import { storage } from '../storage/storage'
import { SHADOW_MODE_DURATION_MS } from '../storage/types'

const toggle = document.getElementById('enabled-toggle') as HTMLInputElement
const toggleSub = document.getElementById('toggle-sub') as HTMLElement
const status = document.getElementById('status') as HTMLElement
const anomalySection = document.getElementById('anomaly-section') as HTMLElement
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement
const reverifyBtn = document.getElementById('reverify-btn') as HTMLButtonElement
const learningSection = document.getElementById('learning-section') as HTMLElement
const nearMissCount = document.getElementById('near-miss-count') as HTMLElement
const nearMissNoun = document.getElementById('near-miss-noun') as HTMLElement
const activateNowBtn = document.getElementById(
  'activate-now-btn'
) as HTMLButtonElement
const trustedSection = document.getElementById('trusted-section') as HTMLElement
const trustedList = document.getElementById('trusted-list') as HTMLUListElement

function setStatus(text: string, kind: 'idle' | 'active' | 'alert' | 'learning'): void {
  status.textContent = text
  status.classList.remove('active', 'alert', 'learning')
  if (kind === 'active') status.classList.add('active')
  if (kind === 'alert') status.classList.add('alert')
  if (kind === 'learning') status.classList.add('learning')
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

  const inShadow = Date.now() - config.installedAt < SHADOW_MODE_DURATION_MS
  if (inShadow) {
    learningSection.hidden = false
    nearMissCount.textContent = String(config.nearMissCount)
    nearMissNoun.textContent = config.nearMissCount === 1 ? 'event' : 'events'
  } else {
    learningSection.hidden = true
  }

  renderTrustedDomains(config.trustedDomains)

  const anomaly = await storage.getAnomaly()
  if (anomaly && anomaly.severity === 'stable-mismatch') {
    anomalySection.hidden = false
    setStatus('Anomaly', 'alert')
    return
  }
  anomalySection.hidden = true
  if (inShadow) {
    setStatus('Learning', 'learning')
    return
  }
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

activateNowBtn.addEventListener('click', async () => {
  await storage.deactivateShadowMode()
  await render()
})

void render()

// HomeTown Security — popup UI.
// Single primary toggle + conditional anomaly section.
// Spec: docs/specs/mvp_features.md §Premium Workspace UI, CLAUDE.md §8.

import { storage } from '../storage/storage'

const toggle = document.getElementById('enabled-toggle') as HTMLInputElement
const toggleSub = document.getElementById('toggle-sub') as HTMLElement
const status = document.getElementById('status') as HTMLElement
const anomalySection = document.getElementById('anomaly-section') as HTMLElement
const continueBtn = document.getElementById('continue-btn') as HTMLButtonElement
const reverifyBtn = document.getElementById('reverify-btn') as HTMLButtonElement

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

async function render(): Promise<void> {
  const config = await storage.getConfig()
  toggle.checked = config.enabled
  setToggleSub(config.enabled)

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
  setToggleSub(toggle.checked)
  // Don't overwrite the alert status if an anomaly is showing.
  if (anomalySection.hidden) {
    setStatus(toggle.checked ? 'Active' : 'Paused', toggle.checked ? 'active' : 'idle')
  }
})

continueBtn.addEventListener('click', async () => {
  // Re-anchor: clear stored fingerprint so the next protected-domain visit
  // treats this device as first-run and stores a fresh anchor.
  await storage.clearFingerprint()
  await storage.clearAnomaly()
  await chrome.action.setBadgeText({ text: '' })
  await render()
})

reverifyBtn.addEventListener('click', async () => {
  // Dismiss without re-anchoring. The stored fingerprint stays; the next
  // visit from this device will flag again until the user re-verifies.
  await storage.clearAnomaly()
  await chrome.action.setBadgeText({ text: '' })
  await render()
})

void render()

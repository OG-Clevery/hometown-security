// HomeTown Security — background service worker entry.
// Phase 2 scaffold. Session Anchor decision logic per
// docs/specs/session_anchor.md will be added in subsequent commits.

chrome.runtime.onInstalled.addListener(() => {
  console.info('[HomeTown Security] installed')
})

chrome.webNavigation.onBeforeNavigate.addListener(() => {
  // Placeholder. Top-level listener registration satisfies MV3 service worker
  // rehydration discipline (CLAUDE.md §4, .claude/rules/extension.md).
})

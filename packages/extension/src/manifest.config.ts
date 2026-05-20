import { defineManifest } from '@crxjs/vite-plugin'
import { AI_DOMAINS, PROTECTED_DOMAINS } from './config/domains'

const aiMatches = AI_DOMAINS.map((d) => `https://${d}/*`)
const protectedMatches = PROTECTED_DOMAINS.map((d) => `https://${d}/*`)

export default defineManifest({
  manifest_version: 3,
  name: 'HomeTown Security',
  version: '0.0.0',
  description: 'Zero-cloud, edge-first, deterministic browser security',
  permissions: ['storage', 'tabs', 'webNavigation', 'notifications', 'scripting'],
  // Capability declaration only — grants NO host access at install time.
  // Each user-added Watched Domain triggers a native per-host prompt via
  // chrome.permissions.request(). See CLAUDE.md §10 + .claude/rules/extension.md
  // Scripting + Optional Host Permissions Discipline.
  optional_host_permissions: ['https://*/*'],
  background: {
    service_worker: 'src/background.ts',
    type: 'module'
  },
  content_scripts: [
    {
      matches: aiMatches,
      js: ['src/content.ts'],
      run_at: 'document_idle'
    },
    {
      matches: protectedMatches,
      js: ['src/content-anchor.ts'],
      run_at: 'document_idle'
    }
  ],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'HomeTown Security'
  },
  // Hard-enforce the zero-cloud privacy contract (CLAUDE.md §1, §5):
  // - connect-src 'none' blocks all outbound fetch / XHR / WebSocket / EventSource
  //   from extension pages (popup, options, background) at the browser layer.
  // - object-src 'none' eliminates legacy plugin attack surface.
  // - default-src 'self' restricts everything else to bundled assets.
  // MV3 also forbids 'unsafe-eval'/'unsafe-inline' by default, so we don't repeat.
  content_security_policy: {
    extension_pages: "default-src 'self'; connect-src 'none'; object-src 'none'"
  }
})

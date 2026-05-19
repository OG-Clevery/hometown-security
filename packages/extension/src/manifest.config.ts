import { defineManifest } from '@crxjs/vite-plugin'
import { AI_DOMAINS } from './config/domains'

const matches = AI_DOMAINS.map((d) => `https://${d}/*`)

export default defineManifest({
  manifest_version: 3,
  name: 'HomeTown Security',
  version: '0.0.0',
  description: 'Zero-cloud, edge-first, deterministic browser security',
  permissions: ['storage', 'tabs', 'webNavigation'],
  background: {
    service_worker: 'src/background.ts',
    type: 'module'
  },
  content_scripts: [
    {
      matches,
      js: ['src/content.ts'],
      run_at: 'document_idle'
    }
  ],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'HomeTown Security'
  }
})

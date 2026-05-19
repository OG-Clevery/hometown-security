import type {
  FingerprintRecord,
  Fingerprint,
  StableSignals,
  SemiStableSignals
} from '../storage/types'

export async function generateFingerprint(
  cachedAudioContextHash?: string
): Promise<FingerprintRecord> {
  const stable = collectStableSignals()
  const semiStable = await collectSemiStableSignals(cachedAudioContextHash)
  const fingerprint: Fingerprint = { stable, semiStable }
  const hash = await sha256(JSON.stringify(fingerprint))
  return {
    schemaVersion: 1,
    fingerprint,
    hash,
    anchoredAt: Date.now()
  }
}

function collectStableSignals(): StableSignals {
  return {
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    platform: navigator.platform || 'unknown',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'
  }
}

async function collectSemiStableSignals(
  cachedAudioContextHash?: string
): Promise<SemiStableSignals> {
  return {
    webglRenderer: getWebglParameter('renderer'),
    webglVendor: getWebglParameter('vendor'),
    canvasHash: await getCanvasHash(),
    audioContextHash:
      cachedAudioContextHash ?? (await computeAudioContextHash()),
    screen: {
      width: window.screen.width,
      height: window.screen.height,
      colorDepth: window.screen.colorDepth
    }
  }
}

function getWebglParameter(which: 'renderer' | 'vendor'): string {
  try {
    const canvas = document.createElement('canvas')
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext(
        'experimental-webgl'
      ) as WebGLRenderingContext | null)
    if (!gl) return 'unavailable'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (!ext) return 'redacted'
    const param =
      which === 'renderer'
        ? ext.UNMASKED_RENDERER_WEBGL
        : ext.UNMASKED_VENDOR_WEBGL
    return (gl.getParameter(param) as string) || 'unknown'
  } catch {
    return 'error'
  }
}

async function getCanvasHash(): Promise<string> {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 200
    canvas.height = 50
    const ctx = canvas.getContext('2d')
    if (!ctx) return 'unavailable'
    ctx.textBaseline = 'top'
    ctx.font = "14px 'Arial'"
    ctx.fillStyle = '#f60'
    ctx.fillRect(125, 1, 62, 20)
    ctx.fillStyle = '#069'
    ctx.fillText('HomeTown Security', 2, 15)
    const data = canvas.toDataURL()
    return await sha256(data)
  } catch {
    return 'error'
  }
}

// Heavy: caller should cache the result (passed back in via cachedAudioContextHash).
async function computeAudioContextHash(): Promise<string> {
  type OACtor = new (
    channels: number,
    length: number,
    sampleRate: number
  ) => OfflineAudioContext
  const win = window as unknown as {
    OfflineAudioContext?: OACtor
    webkitOfflineAudioContext?: OACtor
  }
  const Ctor = win.OfflineAudioContext ?? win.webkitOfflineAudioContext
  if (!Ctor) return 'unavailable'
  try {
    const ctx = new Ctor(1, 44100, 44100)
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(10000, ctx.currentTime)
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.setValueAtTime(-50, ctx.currentTime)
    compressor.knee.setValueAtTime(40, ctx.currentTime)
    compressor.ratio.setValueAtTime(12, ctx.currentTime)
    compressor.attack.setValueAtTime(0, ctx.currentTime)
    compressor.release.setValueAtTime(0.25, ctx.currentTime)
    osc.connect(compressor)
    compressor.connect(ctx.destination)
    osc.start(0)
    const buf = await ctx.startRendering()
    const data = buf.getChannelData(0)
    let sum = 0
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i])
    return await sha256(sum.toString())
  } catch {
    return 'error'
  }
}

async function sha256(text: string): Promise<string> {
  const enc = new TextEncoder()
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

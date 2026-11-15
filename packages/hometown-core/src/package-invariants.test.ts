// Mechanical enforcement of the design doc's hard rules. See:
// docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md §6.8
//
// This test file deliberately uses node:fs / node:path. Those are allowed in
// tests (which run in a node-only environment); the runtime-agnostic rule
// applies to NON-test source files only, which this test enforces.
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const packageRoot = join(__dirname, '..')
const srcDir = __dirname
const patternsDir = join(__dirname, 'patterns')

const SOURCE_OF_TRUTH_HEADER = '// Source of truth: docs/specs/detection_patterns.md'

const FORBIDDEN_BUNDLERS = [
  'tsup',
  'esbuild',
  'rollup',
  'vite',
  'webpack',
  'parcel',
  '@swc/core',
  'turbopack'
] as const

// Hard Rule 3 scan list. Patterns are regexes applied to file CONTENT. The
// scan excludes *.test.ts and *.bench.ts files because those legitimately
// need node APIs.
const FORBIDDEN_REFERENCES = [
  { name: "Node 'fs' module import",       regex: /from\s+['"](?:node:)?fs['"]/ },
  { name: "Node 'path' module import",     regex: /from\s+['"](?:node:)?path['"]/ },
  { name: "Node 'os' module import",       regex: /from\s+['"](?:node:)?os['"]/ },
  { name: "Node 'process' module import",  regex: /from\s+['"](?:node:)?process['"]/ },
  { name: "Node 'child_process' import",   regex: /from\s+['"](?:node:)?child_process['"]/ },
  { name: "Node 'url' module import",      regex: /from\s+['"](?:node:)?url['"]/ },
  { name: "Node 'stream' module import",   regex: /from\s+['"](?:node:)?stream['"]/ },
  { name: "Node 'crypto' module import",   regex: /from\s+['"](?:node:)?crypto['"]/ },
  { name: 'Buffer global reference',       regex: /\bBuffer\b/ },
  { name: 'process.* global reference',    regex: /\bprocess\./ },
  { name: 'window.* global reference',     regex: /\bwindow\./ },
  { name: 'document.* global reference',   regex: /\bdocument\./ },
  { name: 'chrome.* extension API',        regex: /\bchrome\./ },
  { name: 'navigator.* global reference',  regex: /\bnavigator\./ },
  { name: 'localStorage global reference', regex: /\blocalStorage\b/ },
  { name: 'sessionStorage global reference', regex: /\bsessionStorage\b/ },
  { name: 'globalThis property access',    regex: /\bglobalThis\./ }
] as const

// Walk src/ recursively and return all .ts file paths
function walkTypeScriptFiles(dir: string): string[] {
  const entries = readdirSync(dir)
  const files: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...walkTypeScriptFiles(full))
    } else if (entry.endsWith('.ts')) {
      files.push(full)
    }
  }
  return files
}

const allTypeScriptFiles = walkTypeScriptFiles(srcDir)
const runtimeSourceFiles = allTypeScriptFiles.filter(
  (f) => !f.endsWith('.test.ts') && !f.endsWith('.bench.ts')
)

describe('Hard Rule 1: no bundler in hometown-core package.json', () => {
  const pkg = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8')
  ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }

  const allDeps = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {})
  }

  for (const bundler of FORBIDDEN_BUNDLERS) {
    it(`does not depend on "${bundler}" (would violate Hard Rule 1)`, () => {
      expect(allDeps).not.toHaveProperty(bundler)
    })
  }
})

describe('Hard Rule 2: every patterns/*.ts file carries the source-of-truth header', () => {
  const patternFiles = readdirSync(patternsDir).filter(
    (f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'index.ts'
  )

  it('finds at least one pattern file (sanity)', () => {
    expect(patternFiles.length).toBeGreaterThan(0)
  })

  for (const file of patternFiles) {
    it(`${file} starts with the source-of-truth header`, () => {
      const content = readFileSync(join(patternsDir, file), 'utf8')
      expect(content.startsWith(SOURCE_OF_TRUTH_HEADER)).toBe(true)
    })
  }
})

describe('Hard Rule 3: runtime source files use no Node-only or browser-only APIs', () => {
  it('finds at least one runtime source file (sanity)', () => {
    expect(runtimeSourceFiles.length).toBeGreaterThan(0)
  })

  for (const filePath of runtimeSourceFiles) {
    const relativePath = relative(srcDir, filePath).split(sep).join('/')
    const content = readFileSync(filePath, 'utf8')

    for (const { name, regex } of FORBIDDEN_REFERENCES) {
      it(`${relativePath} does not contain: ${name}`, () => {
        expect(content).not.toMatch(regex)
      })
    }
  }
})

describe('Regex-state rule: no stateful use of global/sticky regexes in runtime source', () => {
  // A /g or /y regex keeps lastIndex between calls, so .test() and .exec()
  // on a shared (module-level) one give input-dependent results across calls.
  // String.prototype.replace / match / matchAll reset lastIndex and are safe.
  const NAMED_STATEFUL_REGEX = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+\/[dgimsuvy]*[gy][dgimsuvy]*/g
  const INLINE_STATEFUL_CALL = /\/[dgimsuvy]*[gy][dgimsuvy]*\.(?:test|exec)\(/

  function violations(content: string): string[] {
    const found: string[] = []
    if (INLINE_STATEFUL_CALL.test(content)) found.push('<inline>')
    for (const m of content.matchAll(NAMED_STATEFUL_REGEX)) {
      const name = m[1] ?? ''
      if (new RegExp(`\\b${name}\\.(?:test|exec)\\(`).test(content)) found.push(name)
    }
    return found
  }

  it('scanner self-test: flags known violations and allows safe uses', () => {
    expect(violations("const RE = /a[/]b/gi\nif (RE.test(x)) {}")).toEqual(['RE'])
    expect(violations('const RE = /ab/y\nRE.exec(x)')).toEqual(['RE'])
    expect(violations('if (/ab/g.test(x)) {}')).toEqual(['<inline>'])
    expect(violations('const RE = /ab/g\nx.replace(RE, y); x.match(RE)')).toEqual([])
    expect(violations('const RE = /ab/i\nRE.test(x)')).toEqual([])
  })

  for (const filePath of runtimeSourceFiles) {
    const relativePath = relative(srcDir, filePath).split(sep).join('/')
    const content = readFileSync(filePath, 'utf8')

    it(`${relativePath}: no .test()/.exec() on a /g or /y regex`, () => {
      expect(violations(content)).toEqual([])
    })
  }
})

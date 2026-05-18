# **CLAUDE CODE MAX — DEFINITIVE IMPLEMENTATION PROMPT**

# **HomeTown Security Browser Shield MVP**

## **Phase 1: Environment & Workspace Scaffolding**

Configure a pnpm-workspace monorepo containing three core subdirectories:

* packages/extension  
  * Pre-configured for a Vite \+ TypeScript Chrome Manifest V3 browser extension layout.  
* packages/daemon  
  * Pre-configured as a standard Rust binary crate, but intentionally empty for Phase 1\.  
* packages/mobile  
  * Empty layout container reserved for future mobile work.

Create the following root-level files and configuration:

* package.json  
* pnpm-workspace.yaml  
* .gitignore  
* CLAUDE.md

Verify all workspace linkages, installs, and build commands run cleanly without warnings or broken references.

The `.gitignore` must properly exclude:

* node\_modules  
* dist  
* target  
* .DS\_Store

---

# **CLAUDE.md — Vanguard Perimeter Behavioral Governance**

## **1\. Project Philosophy**

* Zero-Cloud, Edge-First:  
  Absolutely no data, telemetry, code snippets, session hashes, or clipboard payloads may be transmitted to external servers. Everything processes exclusively on the local endpoint.  
* Minimalist Enterprise Aesthetic:  
  Frontend interfaces use Dark Mode by default.  
  Primary Palette:  
  * Deep Obsidian Black backgrounds  
  * Rich blue accents  
  * Thin silver divider lines  
  * Clean white typography  
  * Extremely sparse Lime Green accents reserved only for verified active security states  
* Preferred typography:  
  * Satoshi  
  * Cabinet Grotesk  
  * system sans-serif fallbacks  
* No Technical Bloatware:  
  Code paths must optimize for:  
  * battery life  
  * low memory footprint  
  * cold-start responsiveness  
  * minimal execution cycles  
  * deterministic runtime behavior

---

## **2\. System Commands**

* Build Monorepo:  
  pnpm build  
* Run Extension Development:  
  cd packages/extension && pnpm dev  
* Build Rust Daemon:  
  cd packages/daemon && cargo build  
* Format Codebase:  
  pnpm lint && cargo fmt

---

## **3\. Architecture Rules**

1. Separation of Concerns  
   The browser extension may access browser-exposed runtime and rendering properties required for local Session Anchor generation during MVP phases.  
   Direct OS-level hardware access, native system calls, privileged device inspection, and filesystem orchestration must remain isolated to the Rust daemon via Chrome Native Messaging beginning only in Phase 3+.  
2. Deterministic Security  
   Do not introduce:  
   * neural network wrappers  
   * probabilistic cloud classification  
   * remote AI security inference  
3. Security evaluations must rely on:  
   * deterministic regex parsing  
   * heuristic scoring  
   * token signatures  
   * explicit rule systems  
   * hardware-level cryptographic primitives  
4. No External Storage APIs  
   All persistence must use:  
   * chrome.storage.local  
   * local encrypted system files via the Rust daemon (Phase 3+ only)  
5. MVP-First Discipline (Spare-Time Velocity)  
   For Phases 1–2:  
   * all functionality must remain entirely browser-local  
   * no Native Messaging  
   * no Rust daemon execution  
   * no firewall manipulation  
   * no proxy manipulation  
   * no system-level networking rules  
6. Use only:  
   * Web APIs  
   * Web Crypto  
   * chrome.storage.local  
7. Prioritize:  
   * zero-input UX  
   * low-friction interaction  
   * minimal Manifest V3 permissions  
8. Core MVP Scope  
   * Session Anchor  
     Structured browser fingerprinting using stable \+ semi-stable signals with Web Crypto binding and similarity-threshold evaluation.  
   * Clipboard Sieve  
     Deterministic regex \+ heuristic PII detection on known AI domains using conservative scoring thresholds.  
   * Configurable Protected Domains  
     Default protected domains:  
     * gmail  
     * outlook  
     * stripe  
     * quickbooks  
     * salesforce  
   * Plain-English Alerts  
     All alerts must remain:  
     * objective  
     * concise  
     * non-technical  
     * non-alarmist  
     * non-spammy  
9. Local Data Lifecycle  
   Stored fingerprints, heuristics, and protected-domain configurations must support:  
   * schema versioning  
   * bounded retention  
   * deterministic migrations  
   * rollback safety  
   * safe invalidation during upgrades  
10. All chrome.storage.local objects must include:  
    * schemaVersion metadata  
11. No Remote Code Execution  
    Absolutely prohibit:  
    * remote-loaded scripts  
    * eval()  
    * Function()  
    * dynamic runtime code execution  
    * CDN-hosted runtime dependencies

---

## **4\. Runtime Constraints**

* Background listeners must remain event-driven.  
* Avoid polling loops entirely.  
* No persistent CPU loops inside extension contexts.  
* Clipboard analysis must complete within a single animation frame under normal paste sizes.  
* Long-running synchronous parsing is prohibited on the UI thread.  
* Fingerprint recomputation must be aggressively cached and rate-limited.  
* No continuous background monitoring systems may exist inside extension runtime contexts.

---

## **5\. Dependency Governance**

* Prefer zero-dependency implementations whenever practical.  
* All third-party dependencies must have:  
  * active maintenance  
  * clear operational justification  
  * minimal bundle impact  
* Avoid heavyweight abstraction frameworks for simple utility behavior.  
* Dependency additions affecting:  
  * permissions  
  * runtime behavior  
  * bundle size  
  * security posture  
* require explicit human approval.

---

## **6\. Bundle Constraints**

* Extension bundles must remain optimized for:  
  * cold-start responsiveness  
  * low memory overhead  
  * rapid service worker wake-up  
* Avoid:  
  * unnecessary polyfills  
  * oversized UI frameworks  
  * heavyweight runtime abstractions  
* Content scripts must remain:  
  * minimal  
  * narrowly scoped  
  * domain-constrained

---

## **7\. Privacy & Retention Constraints**

* No persistent behavioral event logging is permitted during MVP phases.  
* Runtime diagnostics must remain ephemeral and session-local.  
* Diagnostics must clear automatically upon service worker suspension.  
* Raw clipboard payloads must never be written to disk.  
* Avoid storing sensitive raw user content whenever possible.  
* Prefer transient in-memory processing and deterministic sanitization.

---

## **8\. MV3 Lifecycle Discipline**

* Background logic must tolerate frequent service worker suspension and rehydration.  
* Runtime-critical state must never rely solely on in-memory globals.  
* Persist critical state via:  
  * chrome.storage.local  
  * session storage where appropriate  
* Event listeners must register at top-level script scope to ensure reliable worker wake-up behavior.

---

## **9\. Performance & Anti-Pattern Guardrails**

Prevent Passive Surveillance Creep.

* Broad DOM MutationObserver monitoring is prohibited.  
* MutationObservers must remain:  
  * narrowly scoped  
  * performance-justified  
  * temporary when possible  
* Prefer:  
  * explicit user actions  
  * discrete event triggers  
  * paste  
  * copy  
  * submit  
* over continuous text-area monitoring or behavioral surveillance.

---

## **10\. Testability Requirements**

* Heuristic scoring logic must remain deterministic and unit-testable.  
* Given identical input, heuristic output must remain identical across test runs.  
* Fingerprint comparison logic must remain isolated from browser listeners for headless testing support.  
* Sanitization routines must include regression coverage for:  
  * malformed inputs  
  * false positives  
  * edge-case formatting  
  * mixed-content payloads  
* Content-script behavior must remain testable independently from popup/UI systems.

---

## **11\. Failure-State Philosophy**

* Fail gracefully and silently whenever possible.  
* Detection uncertainty must never block core browser workflows.  
* Security behavior must degrade safely rather than interrupting user activity.  
* UX trust takes priority over aggressive enforcement.  
* Favor conservative under-detection over false-positive fatigue.

---

## **12\. Coding Style Rules**

### **TypeScript**

* Strict type checking required.  
* No implicit any assignments.  
* Use modern ES modules.  
* Prefer small deterministic utility modules over large abstractions.

### **Rust**

* Prefer explicit Result-based error propagation.  
* Avoid unwrap() and expect() in production logic.  
* Ensure all native handles close safely on exit.

---

## **13\. Human Approval Checklist (Stop Conditions)**

Claude Code Max must halt development and request direct human approval before:

1. Writing filesystem modification scripts inside the Rust daemon workspace.  
2. Altering:  
   * routing tables  
   * proxy rules  
   * pfctl  
   * netsh  
   * firewall behavior  
   * system networking behavior  
3. Expanding Manifest permissions into:  
   * broad host permissions  
   * unrestricted scripting  
   * native execution capabilities  
   * persistent monitoring capabilities

---

# **Phase 2: Vanguard Perimeter Browser Shield MVP**

Inside packages/extension:

Scaffold a complete Chrome Manifest V3 extension using only the following permissions:

* storage  
* tabs  
* webNavigation

Do not introduce additional permissions without explicit approval.

Configure Vite to cleanly bundle:

* background.ts  
* content.ts  
* popup.ts

Requirements:

* no runtime compilation loops  
* no fragmented script paths  
* stable build output  
* deterministic bundling behavior

Declare content scripts statically in manifest.json only for explicitly approved AI domains.

---

## **Feature 1 — Session Anchor**

Implement a background utility in background.ts that listens for:

* webNavigation.onBeforeNavigate  
* tab updates

on protected business domains.

Default protected domains:

* stripe.com  
* quickbooks.intuit.com  
* mail.google.com  
* outlook.office.com

Protected domains must remain configurable through chrome.storage.local.

Generate a structured local fingerprint object using:

### **Stable Signals**

* hardwareConcurrency  
* platform  
* timezone

### **Semi-Stable Signals**

* WebGL renderer  
* unmasked vendor  
  * graceful fallback required if WEBGL\_debug\_renderer\_info is unavailable  
* Canvas rendering hash  
* AudioContext fingerprint  
  * compute once on install  
  * cache aggressively  
* screen properties

Store:

* full fingerprint object  
* SHA-256 Web Crypto binding  
* schemaVersion metadata

inside chrome.storage.local.

Fingerprint evaluation must use:

* similarity thresholds  
* exact matching for stable signals  
* fuzzy tolerance for semi-stable signals

Do not use raw hash equality as the sole validation mechanism.

---

## **Feature 2 — Clipboard Sieve**

Implement content.ts as a lightweight event-driven paste interceptor.

Restrictions:

* ONLY activate on approved AI interfaces and bulk-ingestion tools.  
* No broad web-wide clipboard interception.

Default domains:

* chat.openai.com  
* claude.ai  
* gemini.google.com  
* perplexity.ai  
* notion.so

Clipboard inspection must remain:

* offline  
* deterministic  
* non-blocking  
* local-only

Use deterministic regex \+ heuristic scoring.

Example heuristic weights:

* bulk email lists → \+3  
* API keys (sk-\*) → \+5  
* financial routing patterns → \+5  
* CSV-like structures → \+2

Bias heavily toward:

* conservative thresholds  
* under-detection  
* low-friction UX  
* trust preservation

If threshold is exceeded:

1. Temporarily pause paste execution.  
2. Render an inline overlay modal using:  
   * Shadow DOM isolation  
   * CSP-safe rendering  
   * no inline scripts  
3. Present:  
* \[ Continue Paste \] (default)  
* \[ Sanitize & Paste \]

The default interaction must always favor minimal friction.

### **Deterministic Sanitization Rules**

* API tokens  
  → \[REDACTED\_API\_KEY\]  
* Bulk email lists  
  → \[REDACTED\_EMAIL\_LIST\]  
* Financial routing / SSN / card patterns  
  → \[REDACTED\_FINANCIAL\_DATA\]

Preserve:

* surrounding structure  
* formatting  
* non-sensitive user content  
  whenever possible.

Do not permanently store clipboard payloads.

---

## **Feature 3 — Premium Workspace UI**

Implement popup.html \+ popup.ts.

Requirements:

* minimalist premium dark-mode aesthetic  
* Obsidian Black base  
* subtle blue/silver structure lines  
* white typography  
* restrained lime-green verified-state accents

UI scope must remain intentionally minimal.

Primary interaction:

* “Secure My Workspace” toggle

Avoid:

* analytics dashboards  
* noisy metrics  
* unnecessary configuration complexity

---

## **First Run Diagnostic**

On initial install:

Display a clean success toast:

“Workspace secured — X business domains now protected.”

The experience should feel:

* calm  
* premium  
* non-alarmist  
* instantaneous

---

## **Operational Constraints**

* Ensure 100% local operation.  
* Zero outbound network calls.  
* No cloud analytics.  
* No telemetry.  
* No remote inference systems.  
* No passive behavioral surveillance.  
* No hidden background monitoring systems.

Verify:

* clean MV3 lifecycle handling  
* deterministic event behavior  
* graceful service-worker suspension recovery  
* minimal runtime overhead  
* stable extension startup performance  
* CSP compatibility  
* zero TypeScript strict-mode violations  
* no unnecessary dependencies


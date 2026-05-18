# Threat Model

## Defended Threats

- **T1:** User accidentally pastes secrets or PII (API keys, customer data, financials) into a public LLM
- **T2:** Stolen session cookies replayed from a different device against protected business domains
- **T3:** Bulk PII (email lists, customer records) leaked to AI tools or bulk-ingestion interfaces
- **T4:** Phishing-induced session hijack on financial / business domains where stable device signals would differ

---

## Undefended Threats (Explicit Non-Goals)

> See also: [non_goals.md](./non_goals.md)

- **N1:** Malware already running on the user's machine (out of scope — we are not an EDR)
- **N2:** Browser zero-days and renderer compromises
- **N3:** Network-level MITM (TLS is the right layer for this)
- **N4:** Insider threats acting with legitimate credentials from the legitimate device
- **N5:** Data already pasted before the extension was installed
- **N6:** Side-channel attacks (timing, cache, hardware)

---

## Trust Boundaries

- **Trusted**
  - The user's local machine
  - Web Crypto primitives (SubtleCrypto)
  - `chrome.storage.local`
- **Semi-trusted**
  - The browser runtime itself — we tolerate suspension and process restarts, but assume the runtime is not actively compromised
- **Untrusted**
  - Every external network endpoint
  - Every webpage DOM (including pages we run content scripts on)
  - The clipboard contents themselves until classified

---

## Attacker Capabilities Assumed

- Can observe pages the user visits (no malware assumed on the user's machine)
- Can attempt to spoof fingerprint signals via DevTools overrides, browser extensions, or modified user agents
- Cannot modify the HomeTown Security extension code post-install (Chrome integrity-checks signed extensions)
- Cannot exfiltrate `chrome.storage.local` without already having broader access

---

## Attacker Capabilities NOT Assumed

- Cannot install OS-level keyloggers (covered by N1)
- Cannot inject arbitrary code into the extension's service worker
- Cannot bypass MV3 permission boundaries

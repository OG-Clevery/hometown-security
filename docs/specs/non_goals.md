# Non-Goals — Explicit Scope Exclusions

HomeTown Security is NOT and will not become:

- A password manager
- A DLP (Data Loss Prevention) suite
- A SIEM or logging platform
- An EDR / endpoint protection agent
- A VPN or network firewall
- An identity provider
- A vulnerability scanner
- A compliance-reporting tool (HIPAA / SOC2 / etc. dashboards)
- A team-admin / multi-tenant management product (MVP is single-user)
- A behavioral analytics / user-monitoring product

---

## Enforcement

Requests for any of the above must be **rejected at the spec level**, not the code level.

If a real user need maps to one of these categories, the correct answer is:

> "Use a dedicated tool alongside HomeTown Security."

NOT:

> "Add it here."

This file is binding. Any future feature proposal that overlaps with a non-goal requires:
1. Founder review
2. An explicit amendment to this file (removing the relevant non-goal)

Before that amendment, no implementation work may begin.

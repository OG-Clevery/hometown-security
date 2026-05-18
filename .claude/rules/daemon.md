# Daemon Rules — HomeTown Security

- **Not active until Phase 3**
- All Phase 3+ work requires explicit founder approval before introduction

## Constraints
- No filesystem modification scripts without approval
- No network routing, firewall, or proxy changes without approval
- All system calls must be explicit and safe
- Native Messaging is the only allowed extension ↔ daemon channel
- No outbound network calls of any kind

## Rust Standards
- No `unwrap()` / `expect()` in production code paths
- Use `Result` propagation everywhere
- Prefer `?` operator over panic-on-error
- Ensure safe cleanup of all native resources (file handles, sockets, etc.)
- No `unsafe` blocks without documented justification and review

## Resource Management
- All native handles must close safely on exit
- No leaked file descriptors
- No background threads that outlive the daemon process

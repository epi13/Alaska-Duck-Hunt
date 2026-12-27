# Agent Guide

Preserve the pure deterministic systems in `src/core`, keep content data-driven in `src/data`, and use Phaser only as a presentation adapter. Never introduce copyrighted game assets. Run `npm run check` and `npm run test:e2e` before handoff. Update `CODEX_PROGRESS.md` after substantial phases. Regulatory information requires official citations, a verification date, and the in-game disclaimer.

## Native branch paths

On native-mncs the deterministic systems are in mncs/hunt and the native
catalogs and game loop are in mncs/desktop. Run make check and
make native-package with the dependencies in docs/mncs.md. The original
browser paths and both npm checks above belong to the separate mncs-port
reference worktree at 1300973. Keep that reference available for parity
comparisons without making it a native build dependency.

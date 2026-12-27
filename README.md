# Alaska Duck Hunt

A native MNCS arcade hunting game set across twelve Alaska habitats.
Identify birds, avoid protected lookalikes and follow the husky through
cover in guided missions. The Linux port is playable and still in progress.

## Play

Extract the Linux x86-64 archive and run `./alaska`. Press Enter to start
Classic, C for the campaign map, M for all nine modes, P for player records (then C for Campaign grades), G for the field guide, I for credits and legal information, L for the controller simulator or S for audio and motion. Aim with the
pointer, click or press Space to fire, use R or right-click to reload and
Escape to pause. F toggles fullscreen. [Full instructions and limitations](docs/native.md)

## Build and verify

Install the [MNCS and SDL dependencies](docs/mncs.md), then run

```sh
make check
make play
make native-package
```

The native branch has no browser toolchain dependency. Game rules and
rendering decisions are in MNCS. The current runtime still links an SDL3
adapter written in C. See [architecture](docs/architecture.md),
[verification](docs/testing.md) and [distribution](docs/deployment.md).
Design and art notes describe the original game and include features that
have yet to reach the desktop build.

## Assets

- `assets/runtime/` contains the art, audio and metadata used by the game.
- `assets/generated/` keeps production masters, prompts and provenance.
- `assets/references/` holds reference collections and attribution.

The Linux package copies only runtime files listed in `native/resources.txt`.
Run `make verify-inputs` to check the asset inventory and audio provenance.

## Regulatory disclaimer

**ALASKA DUCK HUNT is a fictional arcade game—not hunting instruction or legal advice.** Its round limits, seasons, scores, locations and objectives are invented for play. Real rules change by year, species, region and game-management unit, land manager, residency and subsistence eligibility, permit or registration requirement, emergency order, and hunting method. Before hunting, identify every bird and consult current Alaska Department of Fish and Game regulations, applicable U.S. Fish & Wildlife Service regulations, emergency orders, permit conditions, and land-manager rules. If uncertain, do not shoot.

Research policy and authoritative links are documented in [regulatory sources](docs/regulatory-sources.md) and [species data](docs/species-data.md).

## Contributing, license, and credits

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [CHANGELOG.md](CHANGELOG.md). Code and original generated game assets are released under the [MIT License](LICENSE). Regulatory facts are attributed to their official public sources; agency names and marks are not project endorsements.

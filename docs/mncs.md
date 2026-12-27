# Building Alaska Duck Hunt

Use the release MNCS CLI with the C11 backend, GNU Make, Bash, GCC or a
compatible C11 compiler, jq, Perl, GNU coreutils, tar and development headers
for SDL3, SDL3_image, SDL3_ttf and libsndfile. The default font is Adwaita
Sans. Set MNCS_FONT to another installed TrueType file if needed.

The default sibling paths and Make overrides are

| Variable | Default |
| --- | --- |
| MNCS | mncs-gen10 |
| ENGINE | ../mncs-engine/language/mncs |
| STDLIB | ../mncs-stdlib/library |
| SURFACE | ../mncs-platform/providers/sdl3 |
| TESTLIB | ../mncs-test/native |
| TEST_STEPS | 5000000 |
| SDK | /usr |
| BUILD | build/native |

The current consumer was checked with engine 752f495, stdlib 177e138 and
platform 50c9a19. SDK supplies the include directory. SDL_LIBS can override
the Linux linker flags. TESTLIB is only needed for the MNCS test suites.

```sh
make check
make play
make native-package
```

The native build reads the checked-in MNCS modules and media directly.
For historical behavior comparisons only, use a separate worktree at
commit 1300973. The browser sources, offline deployment recipe and original
asset generators remain there. Keep parity checks separate from the native
build and never regenerate source media as part of a game build.

See [architecture](architecture.md), [testing](testing.md) and
[known gaps and controls](native.md).

## Native foliage

The regional wind model uses the round seed (the date seed for Daily)
and a separate range of counter-based random draws. It keeps the authored
travel direction, exposure, weather response and material coefficients.
Individual gusts differ from the browser version's string-seeded stream.
Scent cues send a damped ripple through nearby plants. Water cues do not.
Reduced motion draws each whole prop at its authored angle.

The native renderer samples the bend curve in 24 horizontal bands per
moving prop. Each band shares its screen edge with the next. The lean
moves band centers horizontally to avoid gaps on software renderers.
This approximates the original two-pixel rows and whole-sprite rotation.

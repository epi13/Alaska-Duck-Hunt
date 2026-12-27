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
| SDK | /usr |
| BUILD | build/native |

The current consumer was checked with engine 7cc5a80, stdlib 177e138 and
platform 3d50323. SDK supplies the include directory. SDL_LIBS can override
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

# Linux distribution

Run `make check native-package` with the [native dependencies](mncs.md).
The resulting archive is `build/native/Alaska-Duck-Hunt-linux-x86_64.tar.gz`.
It includes the executable, bound resources, licenses and running guide.
Only the files referenced in the resource list under `assets/runtime` ship.
Production masters and reference collections stay in the checkout.
Extract the entire directory and run `./alaska` inside it. The SDL family,
libsndfile and a font are system dependencies. The workflow performs no
publication or automatic deployment.

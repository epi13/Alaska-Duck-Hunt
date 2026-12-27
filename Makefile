SHELL := /bin/bash
.DELETE_ON_ERROR:
MNCS ?= mncs-gen10
ENGINE ?= ../mncs-engine/language/mncs
STDLIB ?= ../mncs-stdlib/library
SURFACE ?= $(firstword $(wildcard ../mncs-platform/providers/sdl3 ../mncs-platform/.worktrees/platform-main-integration/providers/sdl3))
TESTLIB ?= ../mncs-test/native
TEST_STEPS ?= 5000000
BUILD ?= build/native
PROGRAM := $(BUILD)/modules
SDK ?= /usr
SDL_LIBS ?= -l:libSDL3.so.0 -l:libSDL3_image.so.0 -l:libSDL3_ttf.so.0 -l:libsndfile.so.1
MODULES := $(wildcard mncs/hunt/*.mncs mncs/desktop/*.mncs) $(ENGINE)/engine/platform/surface.mncs $(ENGINE)/engine/math/picking.mncs $(ENGINE)/engine/simulation/motion.mncs $(STDLIB)/core/random.mncs $(STDLIB)/std/clock.mncs
.PHONY: native play check verify-inputs test
check: verify-inputs test native-check
verify-inputs:
	@test ! -e public/assets || { echo "Move public/assets into the shared assets tree"; exit 1; }
	@sha256sum --quiet -c native/assets.sha256
	@find assets -type f -print | LC_ALL=C sort | diff -u <(cut -c67- native/assets.sha256 | LC_ALL=C sort) -
	@awk 'NR == 1 {next} $$1 !~ /^[0-9]+$$/ || $$1 < 1 || $$1 >= 2048 || ids[$$1]++ || NF < 2 || ($$2 ~ /^(public|assets)\// && $$2 !~ /^assets\/runtime\//) {print "invalid resource", NR; bad=1} END {exit bad}' native/resources.txt
	@awk '$$2 ~ /^assets\/runtime\// {print $$2}' native/resources.txt | while read -r path; do test -s "$$path" || { echo "Missing $$path"; exit 1; }; done
	@jq -e '(.assets | length == 42) and all(.assets[]; .originalProceduralSynthesis and (.externalRecordingUsed == false))' assets/generated/audio/manifest.json >/dev/null
	@jq -r '.assets[] | (.masterSha256+"  "+.masterPath), (.processedSha256+"  "+.processedPath)' assets/generated/audio/manifest.json | sha256sum --quiet -c -
	@diff -u <(jq -r '.assets[].processedPath' assets/generated/audio/manifest.json | LC_ALL=C sort) <(awk '$$2 ~ /^assets\/runtime\/audio\// {print $$2}' native/resources.txt | LC_ALL=C sort)
	@echo "Verified source media, regional resources and audio provenance"
test:
	@mkdir -p $(BUILD)
	@set -e; for suite in tests desktop-tests; do \
		$(MNCS) test mncs/$$suite.mncs --library mncs --library $(ENGINE) --library $(STDLIB) --library $(TESTLIB) --step-budget $(TEST_STEPS) --format text >$(BUILD)/$$suite.log; \
		grep -Fx 'native mncs-test: PASS' $(BUILD)/$$suite.log || { head -c 1500 $(BUILD)/$$suite.log; exit 1; }; \
	done
native: $(BUILD)/alaska
play: native
	$(BUILD)/alaska native/resources.txt
$(BUILD)/backend.json: $(MODULES) Makefile
	mkdir -p $(PROGRAM)/{hunt,desktop} $(PROGRAM)/engine/{platform,math,simulation} $(PROGRAM)/mncs/{core,std}
	touch $(BUILD)/compile-start
	cp mncs/hunt/*.mncs $(PROGRAM)/hunt/
	cp mncs/desktop/*.mncs $(PROGRAM)/desktop/
	cp $(ENGINE)/engine/platform/surface.mncs $(PROGRAM)/engine/platform/
	cp $(ENGINE)/engine/math/picking.mncs $(PROGRAM)/engine/math/
	cp $(ENGINE)/engine/simulation/motion.mncs $(PROGRAM)/engine/simulation/
	cp $(STDLIB)/std/clock.mncs $(PROGRAM)/mncs/std/
	cp $(STDLIB)/core/random.mncs $(PROGRAM)/mncs/core/
	$(MNCS) compile $(PROGRAM)/desktop/app.mncs --target mncs-c11 --emit backend --output-dir $(BUILD) --quiet >$(BUILD)/compile.log
	jq -e '.status == "PASS"' $@ >/dev/null
	@for source in $^; do if [[ "$$source" -nt $(BUILD)/compile-start ]]; then echo "Changed during compilation: $$source. Rebuild required."; exit 1; fi; done
$(BUILD)/program.c: $(BUILD)/backend.json
	jq -r .bytes_hex $< | perl -ne 'chomp;print pack "H*", $$_' >$@
	echo "$$(jq -r .bytes_sha256 $<)  $@" | sha256sum -c -
$(BUILD)/layout.h: $(BUILD)/backend.json $(SURFACE)/layout.jq
	jq -r -f $(SURFACE)/layout.jq $< >$@.tmp && mv $@.tmp $@
$(BUILD)/alaska: $(BUILD)/layout.h $(BUILD)/program.c $(SURFACE)/surface.c
	$(CC) -DMNCS_DATED_WORD -DMNCS_LIVE_DATE -DMNCS_SPATIAL_AUDIO -DMNCS_PROFILE -DMNCS_WINDOW_FLAGS -std=c11 -O2 -ffp-contract=off -I$(SDK)/include -I$(BUILD) $(BUILD)/program.c $(SURFACE)/surface.c $(SDL_LIBS) -lm -o $@

.PHONY: native-check
native-check: native
	head -n 9 native/presets.events >$(BUILD)/edited.events
	$(BUILD)/alaska native/resources.txt $(BUILD)/edited.events $(BUILD)/edited.bmp >$(BUILD)/edited.trace
	$(BUILD)/alaska native/resources.txt native/presets.events $(BUILD)/presets.bmp >$(BUILD)/presets.trace
	diff -u native/presets.expected $(BUILD)/presets.trace
	cmp $(BUILD)/edited.bmp $(BUILD)/presets.bmp
	$(BUILD)/alaska native/resources.txt native/results.events $(BUILD)/results.bmp >$(BUILD)/results.trace
	diff -u native/results.expected $(BUILD)/results.trace
	$(BUILD)/alaska native/resources.txt native/controller.events $(BUILD)/controller.bmp >$(BUILD)/controller.trace
	diff -u native/controller.expected $(BUILD)/controller.trace
	$(BUILD)/alaska native/resources.txt native/classic.events $(BUILD)/classic.bmp >$(BUILD)/classic.trace
	diff -u native/classic.expected $(BUILD)/classic.trace
	$(BUILD)/alaska native/resources.txt native/modes.events $(BUILD)/modes.bmp >$(BUILD)/modes.trace
	diff -u native/modes.expected $(BUILD)/modes.trace
	$(BUILD)/alaska native/resources.txt native/guided.events $(BUILD)/guided.bmp >$(BUILD)/guided.trace
	diff -u native/guided.expected $(BUILD)/guided.trace
	$(BUILD)/alaska native/resources.txt native/guide.events $(BUILD)/guide.bmp >$(BUILD)/guide.trace
	diff -u native/guide.expected $(BUILD)/guide.trace
	$(BUILD)/alaska native/resources.txt native/keyboard.events $(BUILD)/keyboard.bmp >$(BUILD)/keyboard.trace
	diff -u native/keyboard.expected $(BUILD)/keyboard.trace

	@set -e; scratch=$$(mktemp -d $(BUILD)/profile.XXXXXXXX); \
	for name in settings restored records history; do \
		$(BUILD)/alaska native/resources.txt native/$$name.events $(BUILD)/$$name.bmp "$$scratch" >$(BUILD)/$$name.trace; \
		diff -u native/$$name.expected $(BUILD)/$$name.trace; \
	done; \
	cmp $(BUILD)/settings.bmp $(BUILD)/restored.bmp; \
	cmp $(BUILD)/records.bmp $(BUILD)/history.bmp; \
	test "$$(wc -c <"$$scratch/replay-checkpoint.bin")" = 224; \
	invalid=$$(mktemp -d $(BUILD)/invalid.XXXXXXXX); \
	for spec in main:0 main:7 main:9 main:16 main:127 main:129 main:223 main:225 main:1025 daily:7 daily:16 daily:128 daily:224; do \
		file="$$invalid/replay-checkpoint.bin"; \
		if [[ $$spec == daily:* ]]; then file="$$file.20000101"; fi; \
		head -c "$${spec#*:}" /dev/zero >"$$invalid/expected"; \
		cp "$$invalid/expected" "$$file"; \
		if $(BUILD)/alaska native/resources.txt native/restored.events $(BUILD)/invalid.bmp "$$invalid" >"$$invalid/log" 2>&1; then echo "Accepted invalid $$spec"; exit 1; fi; \
		grep -q 'invalid checkpoint length' "$$invalid/log"; \
		cmp "$$file" "$$invalid/expected"; \
		mv "$$file" "$$invalid/$$spec"; \
	done; \
	legacy=$$(mktemp -d $(BUILD)/legacy.XXXXXXXX); \
	head -c 8 "$$scratch/replay-checkpoint.bin" >"$$legacy/replay-checkpoint.bin"; \
	$(BUILD)/alaska native/resources.txt native/restored.events $(BUILD)/legacy.bmp "$$legacy" >$(BUILD)/legacy.trace; \
	diff -u native/restored.expected $(BUILD)/legacy.trace; \
	cmp $(BUILD)/settings.bmp $(BUILD)/legacy.bmp; \
	$(BUILD)/alaska native/resources.txt native/records.events $(BUILD)/migrated.bmp "$$legacy" >$(BUILD)/migrated.trace; \
	diff -u native/records.expected $(BUILD)/migrated.trace; \
	cmp "$$legacy/replay-checkpoint.bin" "$$scratch/replay-checkpoint.bin"; \
	head -c 128 "$$scratch/replay-checkpoint.bin" >"$$legacy/replay-checkpoint.bin"; \
	for name in mission journal; do \
		$(BUILD)/alaska native/resources.txt native/$$name.events $(BUILD)/$$name.bmp "$$legacy" >$(BUILD)/$$name.trace; \
		diff -u native/$$name.expected $(BUILD)/$$name.trace; \
	done; \
	cmp $(BUILD)/mission.bmp $(BUILD)/journal.bmp; \
	cmp -n 8 "$$legacy/replay-checkpoint.bin" "$$scratch/replay-checkpoint.bin"; \
	test "$$(wc -c <"$$legacy/replay-checkpoint.bin")" = 224; \
	for name in clear unlocked tidal flyways; do \
		$(BUILD)/alaska native/resources.txt native/$$name.events $(BUILD)/$$name.bmp "$$legacy" >$(BUILD)/$$name.trace; \
		diff -u native/$$name.expected $(BUILD)/$$name.trace; \
	done; \
	cmp $(BUILD)/clear.bmp $(BUILD)/unlocked.bmp; \
	for name in daily today rollover retry; do \
		$(BUILD)/alaska native/resources.txt native/$$name.events $(BUILD)/$$name.bmp "$$legacy" >$(BUILD)/$$name.trace; \
		diff -u native/$$name.expected $(BUILD)/$$name.trace; \
	done; \
	cmp $(BUILD)/daily.bmp $(BUILD)/today.bmp; \
	test "$$(wc -c <"$$legacy/replay-checkpoint.bin.20000101")" = 8; \
	test "$$(wc -c <"$$legacy/replay-checkpoint.bin.20000102")" = 8; \
	test ! -e "$$legacy/replay-checkpoint.bin.20000103"

.PHONY: native-package
native-package: verify-inputs native-check
	@set -e; stage=$$(mktemp -d $(BUILD)/stage.XXXXXXXX); \
	trap 'rm -rf -- "$$stage"' EXIT; \
	dir="$$stage/Alaska-Duck-Hunt"; mkdir "$$dir"; \
	cp $(BUILD)/alaska LICENSE AUDIO_SOURCES_AND_LICENSES.md native/resources.txt "$$dir/"; \
	cp docs/native.md "$$dir/README.md"; \
	cp docs/regulatory-sources.md "$$dir/"; \
	awk '$$2 ~ /^assets\/runtime\// {print $$2}' native/resources.txt | xargs cp --parents -t "$$dir/"; \
	tar -C "$$stage" -czf $(BUILD)/Alaska-Duck-Hunt-linux-x86_64.tar.gz Alaska-Duck-Hunt

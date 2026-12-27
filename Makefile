SHELL := /bin/bash
.DELETE_ON_ERROR:
MNCS ?= mncs-gen10
ENGINE ?= ../mncs-engine/language/mncs
STDLIB ?= ../mncs-stdlib/library
SURFACE ?= ../mncs-platform/providers/sdl3
BUILD := build/native
PROGRAM := $(BUILD)/modules
SDK ?= /usr
SDL_LIBS ?= -l:libSDL3.so.0 -l:libSDL3_image.so.0 -l:libSDL3_ttf.so.0 -l:libsndfile.so.1
MODULES := $(wildcard mncs/hunt/*.mncs mncs/desktop/*.mncs) $(ENGINE)/engine/platform/surface.mncs $(ENGINE)/engine/math/picking.mncs $(ENGINE)/engine/simulation/motion.mncs $(STDLIB)/core/random.mncs
.PHONY: native play
native: $(BUILD)/alaska
play: native
	$(BUILD)/alaska native/resources.txt
$(BUILD)/backend.json: $(MODULES) Makefile
	mkdir -p $(PROGRAM)/{hunt,desktop} $(PROGRAM)/engine/{platform,math,simulation} $(PROGRAM)/mncs/core
	cp mncs/hunt/*.mncs $(PROGRAM)/hunt/
	cp mncs/desktop/*.mncs $(PROGRAM)/desktop/
	cp $(ENGINE)/engine/platform/surface.mncs $(PROGRAM)/engine/platform/
	cp $(ENGINE)/engine/math/picking.mncs $(PROGRAM)/engine/math/
	cp $(ENGINE)/engine/simulation/motion.mncs $(PROGRAM)/engine/simulation/
	cp $(STDLIB)/core/random.mncs $(PROGRAM)/mncs/core/
	$(MNCS) compile $(PROGRAM)/desktop/app.mncs --target mncs-c11 --emit backend --output-dir $(BUILD) --quiet >$(BUILD)/compile.log
	jq -e '.status == "PASS"' $@ >/dev/null
$(BUILD)/program.c: $(BUILD)/backend.json
	jq -r .bytes_hex $< | perl -ne 'chomp;print pack "H*", $$_' >$@
	echo "$$(jq -r .bytes_sha256 $<)  $@" | sha256sum -c -
$(BUILD)/layout.h: $(BUILD)/backend.json $(SURFACE)/layout.jq
	jq -r -f $(SURFACE)/layout.jq $< >$@.tmp && mv $@.tmp $@
$(BUILD)/alaska: $(BUILD)/layout.h $(BUILD)/program.c $(SURFACE)/surface.c
	$(CC) -std=c11 -O2 -ffp-contract=off -I$(SDK)/include -I$(BUILD) $(BUILD)/program.c $(SURFACE)/surface.c $(SDL_LIBS) -lm -o $@

.PHONY: native-check
native-check: native
	$(BUILD)/alaska native/resources.txt native/classic.events $(BUILD)/classic.bmp >$(BUILD)/classic.trace
	diff -u native/classic.expected $(BUILD)/classic.trace
	$(BUILD)/alaska native/resources.txt native/modes.events $(BUILD)/modes.bmp >$(BUILD)/modes.trace
	diff -u native/modes.expected $(BUILD)/modes.trace
	$(BUILD)/alaska native/resources.txt native/guided.events $(BUILD)/guided.bmp >$(BUILD)/guided.trace
	diff -u native/guided.expected $(BUILD)/guided.trace

	@set -e; scratch=$$(mktemp -d $(BUILD)/profile.XXXXXXXX); \
	for name in settings restored; do \
		$(BUILD)/alaska native/resources.txt native/$$name.events $(BUILD)/$$name.bmp "$$scratch" >$(BUILD)/$$name.trace; \
		diff -u native/$$name.expected $(BUILD)/$$name.trace; \
	done; \
	cmp $(BUILD)/settings.bmp $(BUILD)/restored.bmp

.PHONY: native-package
native-package: native-check
	mkdir -p $(BUILD)/Alaska-Duck-Hunt
	cp $(BUILD)/alaska LICENSE AUDIO_SOURCES_AND_LICENSES.md $(BUILD)/Alaska-Duck-Hunt/
	cp native/resources.txt $(BUILD)/Alaska-Duck-Hunt/
	awk '$$2 ~ /^public\// {print $$2}' native/resources.txt | xargs cp --parents -t $(BUILD)/Alaska-Duck-Hunt/
	tar -C $(BUILD) -czf $(BUILD)/Alaska-Duck-Hunt-linux-x86_64.tar.gz Alaska-Duck-Hunt

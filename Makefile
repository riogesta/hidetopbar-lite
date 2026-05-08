UUID = hidetopbar-lite@gemini.cli
INSTALL_PATH = ~/.local/share/gnome-shell/extensions/$(UUID)
ZIP_NAME = $(UUID).shell-extension.zip

all: build

build:
	glib-compile-schemas schemas/

install: build
	mkdir -p $(INSTALL_PATH)
	cp -r ./* $(INSTALL_PATH)/

pack: build
	@echo "Creating installer: $(ZIP_NAME)"
	@zip -r $(ZIP_NAME) . -x "Makefile" -x "*.md" -x ".git/*" -x "openspec/*" -x "schemas/gschemas.compiled" -x ".gitignore"
	@echo "Done! Kamu bisa menginstal file ini via 'gnome-extensions install $(ZIP_NAME)'"

clean:
	rm -f schemas/gschemas.compiled
	rm -f $(ZIP_NAME)

.PHONY: all build install pack clean

# AETHER MINE LUA NOVA
# Lua 5.4.9 WebAssembly Build

EMCC = emcc
ROOT = ..
OUTPUT = lua54.js

LUA_SOURCES = $(filter-out lua.c luac.c onelua.c ltests.c,$(wildcard *.c))

CFLAGS = -O2 -std=c99 -I.

EMFLAGS = \
	-s WASM=1 \
	-s MODULARIZE=1 \
	-s EXPORT_NAME='AetherLua54' \
	-s ENVIRONMENT=web \
	-s ALLOW_MEMORY_GROWTH=1 \
	-s EXPORTED_FUNCTIONS='["_aether_lua_run","_aether_lua_get_output"]' \
	-s EXPORTED_RUNTIME_METHODS='["ccall","cwrap","UTF8ToString"]'

all:
	$(EMCC) $(CFLAGS) ../aether_lua_web.c $(LUA_SOURCES) $(EMFLAGS) -o $(OUTPUT)

clean:
	rm -f lua54.js lua54.wasm

.PHONY: all clean

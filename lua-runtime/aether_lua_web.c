#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include "lua.h"
#include "lauxlib.h"
#include "lualib.h"

#define OUTPUT_CAP 32768
#define INSTRUCTION_BUDGET 250000
static char output[OUTPUT_CAP];
static size_t output_len = 0;
static int truncated = 0;

static void append_text(const char *s, size_t n) {
    if (!s || n == 0 || output_len >= OUTPUT_CAP - 2) return;
    size_t room = OUTPUT_CAP - 2 - output_len;
    if (n > room) { n = room; truncated = 1; }
    memcpy(output + output_len, s, n);
    output_len += n;
    output[output_len] = '\0';
}

static int safe_print(lua_State *L) {
    int n = lua_gettop(L);
    for (int i = 1; i <= n; ++i) {
        if (i > 1) append_text("\t", 1);
        size_t len = 0;
        const char *s = luaL_tolstring(L, i, &len);
        if (s) append_text(s, len);
        lua_pop(L, 1);
    }
    append_text("\n", 1);
    return 0;
}

static void instruction_limit(lua_State *L, lua_Debug *ar) {
    (void)ar;
    int *remaining = (int *)lua_getextraspace(L);
    *remaining -= 1000;
    if (*remaining <= 0) luaL_error(L, "Execution stopped: instruction limit reached.");
}

int aether_lua_run(const char *source) {
    output_len = 0;
    truncated = 0;
    output[0] = '\0';
    if (!source) source = "";
    lua_State *L = luaL_newstate();
    if (!L) {
        const char *message = "Lua runtime could not allocate memory.";
        append_text(message, strlen(message));
        return 1;
    }
    /* Open only language libraries suitable for a browser sandbox. */
    luaL_requiref(L, LUA_GNAME, luaopen_base, 1); lua_pop(L, 1);
    luaL_requiref(L, LUA_TABLIBNAME, luaopen_table, 1); lua_pop(L, 1);
    luaL_requiref(L, LUA_STRLIBNAME, luaopen_string, 1); lua_pop(L, 1);
    luaL_requiref(L, LUA_MATHLIBNAME, luaopen_math, 1); lua_pop(L, 1);
    luaL_requiref(L, LUA_UTF8LIBNAME, luaopen_utf8, 1); lua_pop(L, 1);
    luaL_requiref(L, LUA_COLIBNAME, luaopen_coroutine, 1); lua_pop(L, 1);
    /* Base-library file loaders are not available in the browser sandbox. */
    lua_pushnil(L); lua_setglobal(L, "dofile");
    lua_pushnil(L); lua_setglobal(L, "loadfile");
    lua_pushcfunction(L, safe_print);
    lua_setglobal(L, "print");
    *(int *)lua_getextraspace(L) = INSTRUCTION_BUDGET;
    lua_sethook(L, instruction_limit, LUA_MASKCOUNT, 1000);
    int status = luaL_loadstring(L, source);
    if (status == LUA_OK) status = lua_pcall(L, 0, LUA_MULTRET, 0);
    if (status != LUA_OK) {
        const char *message = lua_tostring(L, -1);
        append_text("Lua Error: ", 11);
        if (message) append_text(message, strlen(message));
        append_text("\n", 1);
    }
    if (truncated) {
        const char *message = "\n[Output truncated: 32 KB limit]\n";
        append_text(message, strlen(message));
    }
    lua_close(L);
    return status == LUA_OK ? 0 : status;
}

const char *aether_lua_get_output(void) { return output; }

const preloadHelper = require("./preload-helper-plugin");

const buildContext = {
  error: (message) => {
    throw new Error(message);
  },
};

const renameChunks = (bundle) => {
  const plugin = preloadHelper();
  plugin.generateBundle.handler.call(buildContext, {}, bundle);
  return bundle;
};

describe("preloadHelper", () => {
  test("replaces Vite's preload helper with one that just runs the import", async () => {
    const plugin = preloadHelper();

    expect(plugin.load.order).toBe("pre");
    expect(plugin.load.handler("other-module.js")).toBeUndefined();

    const code = plugin.load.handler("\0vite/preload-helper.js");
    expect(code).not.toContain("import.meta");

    const __vitePreload = new Function(`${code.replace("export const", "const")}; return __vitePreload`)();
    await expect(__vitePreload(() => Promise.resolve("module"), [])).resolves.toBe("module");
  });

  test("runs after Vite injects its preload helper", () => {
    expect(preloadHelper().generateBundle.order).toBe("post");
  });

  test("renames __vitePreload in every chunk so a consumer Vite build does not redeclare it", () => {
    const bundle = {
      "playbook-rails.js": {
        type: "chunk",
        code: "const __vitePreload = () => {}; __vitePreload(() => import('./chunks/index.js'))",
      },
      "chunks/index.js": {
        type: "chunk",
        code: "export const ready = __vitePreload",
      },
    };

    renameChunks(bundle);

    expect(bundle["playbook-rails.js"].code).toBe(
      "const __pbViPreload = () => {}; __pbViPreload(() => import('./chunks/index.js'))"
    );
    expect(bundle["chunks/index.js"].code).toBe("export const ready = __pbViPreload");
    expect(JSON.stringify(bundle)).not.toContain("__vitePreload");
  });

  test("fails the build if a chunk still uses import.meta", () => {
    const bundle = {
      "chunks/helper.js": {
        type: "chunk",
        fileName: "chunks/helper.js",
        code: "const url = new URL('./x.js', import.meta.url)",
      },
    };

    expect(() => renameChunks(bundle)).toThrow("chunks/helper.js uses import.meta");
  });

  test("fails the build if a lazy import has dependencies to preload", () => {
    const bundle = {
      "playbook.js": {
        type: "chunk",
        fileName: "playbook.js",
        code: "__vitePreload(() => import('./chunks/kit.js'), __vite__mapDeps([0]))",
      },
    };

    expect(() => renameChunks(bundle)).toThrow("playbook.js has a lazy import with dependencies to preload");
  });

  test("leaves assets alone", () => {
    const bundle = {
      "playbook.css": {
        type: "asset",
        source: "/* __vitePreload */",
      },
    };

    renameChunks(bundle);

    expect(bundle["playbook.css"].source).toBe("/* __vitePreload */");
  });

  test("keeps the new name the same length so source map columns stay aligned", () => {
    const bundle = {
      "entry.js": {
        type: "chunk",
        code: "__vitePreload",
      },
    };

    renameChunks(bundle);

    expect(bundle["entry.js"].code).toHaveLength("__vitePreload".length);
    expect(bundle["entry.js"].code).not.toBe("__vitePreload");
  });
});

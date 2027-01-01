import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";
self.onmessage = async ({ data }) => {
  try {
    const vm = await getQuickJS();
    const cases = [
      ["a", "b", "a"],
      [],
      ["same", "same"],
      ["B", "a", "b"],
      ["__proto__", "__proto__", "constructor"],
    ];
    const results = cases.map((input) => {
      const runtime = vm.newRuntime();
      runtime.setMemoryLimit(8 * 1024 * 1024);
      runtime.setMaxStackSize(128 * 1024);
      runtime.setInterruptHandler(
        shouldInterruptAfterDeadline(Date.now() + 150),
      );
      const ctx = runtime.newContext();
      try {
        const result = ctx.evalCode(
          '"use strict";\n' +
            data +
            "\n;JSON.stringify(unique(" +
            JSON.stringify(input) +
            "))",
        );
        if (result.error) {
          result.error.dispose();
          return false;
        }
        const passed =
          ctx.typeof(result.value) === "string" &&
          ctx.getString(result.value) === JSON.stringify([...new Set(input)]);
        result.value.dispose();
        return passed;
      } finally {
        ctx.dispose();
        runtime.dispose();
      }
    });
    self.postMessage(results);
  } catch {
    self.postMessage(null);
  }
};

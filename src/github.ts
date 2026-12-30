import { catalog } from "./engine.ts";
export type Evidence = { name: string; source: string; url: string };
const modules: Record<string, string> = {
  "react-dom": "React",
  "@angular/core": "Angular",
  "@playwright/test": "Playwright",
  "@nestjs/core": "NestJS",
  next: "Next.js",
  tailwindcss: "Tailwind CSS",
  pg: "PostgreSQL",
  mongoose: "MongoDB",
  vue: "Vue",
  "@types/node": "Node.js",
  "@tensorflow/tfjs": "TensorFlow",
};
export function dependency(id: string) {
  if (Object.hasOwn(modules, id)) return modules[id];
  return catalog.find((s) =>
    s.aliases.some((a) => a.toLowerCase() === id.toLowerCase() && a.length > 2),
  )?.name;
}
export function pathSkills(path: string) {
  const rules: [RegExp, string][] = [
    [/\.tsx?$/, "TypeScript"],
    [/\.jsx?$/, "JavaScript"],
    [/\.py$/, "Python"],
    [/\.rs$/, "Rust"],
    [/\.java$/, "Java"],
    [/\.go$/, "Go"],
    [/\.sql$/, "SQL"],
    [/\.css$/, "CSS"],
    [/\.html$/, "HTML"],
    [/\.cpp$/, "C++"],
    [/\.cs$/, "C#"],
    [/\.tf$/, "Terraform"],
    [/(^|\/)Dockerfile(\.|$)/i, "Docker"],
    [/^\.github\/workflows\/.*ya?ml$/, "GitHub Actions"],
    [/^\.github\/workflows\/.*ya?ml$/, "CI/CD"],
    [/^k8s\/.*ya?ml$/, "Kubernetes"],
  ];
  return rules.filter(([re]) => re.test(path)).map(([, name]) => name);
}
export async function inspectRepo(value: string) {
  const repo = value
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "");
  if (
    !/^[\w-]+\/[\w.-]+$/.test(repo) ||
    repo.endsWith("/..") ||
    repo.endsWith("/.")
  )
    throw Error("Enter a public GitHub URL or owner/repository.");
  const api = "https://api.github.com/repos/" + repo;
  const get = async (path: string) => {
    const res = await fetch(api + path, { signal: AbortSignal.timeout(12000) });
    if (!res.ok)
      throw Error(
        res.status === 403 || res.status === 429
          ? "GitHub request limit reached. Try later."
          : "Check the repository address and public access.",
      );
    return res.json();
  };
  const { tree, sha, truncated } = (await get(
    "/git/trees/HEAD?recursive=1",
  )) as {
    tree: { path: string; type: string; size: number; sha: string }[];
    sha: string;
    truncated: boolean;
  };
  const files = tree.filter(
    (f) =>
      f.type === "blob" &&
      !/(^|\/)(vendor|node_modules|dist|build|coverage|generated)\//.test(
        f.path,
      ),
  );
  const map = new Map<string, Evidence>();
  function push(name: string | undefined, path: string, detail: string) {
    if (name && !map.has(name))
      map.set(name, {
        name,
        source: detail + " · " + path,
        url:
          "https://github.com/" +
          repo +
          "/blob/" +
          sha +
          "/" +
          path.split("/").map(encodeURIComponent).join("/"),
      });
  }
  for (const file of files)
    for (const n of pathSkills(file.path)) push(n, file.path, "File");
  const manifests = files
    .filter(
      (f) =>
        /(^|\/)(package\.json|requirements\.txt)$/.test(f.path) &&
        f.size < 150000,
    )
    .slice(0, 3);
  const code = files
    .filter(
      (f) =>
        /\.[jt]sx?$/.test(f.path) &&
        f.size < 60000 &&
        !f.path.includes(".min."),
    )
    .slice(0, 3);
  let errors = 0;
  for (const file of [...manifests, ...code]) {
    try {
      const blob = await get("/git/blobs/" + file.sha);
      const text = new TextDecoder().decode(
        Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0)),
      );
      if (file.path.endsWith("package.json")) {
        const pkg = JSON.parse(text);
        for (const id of Object.keys({
          ...pkg.dependencies,
          ...pkg.devDependencies,
        }))
          push(dependency(id), file.path, id);
      } else if (file.path.endsWith(".txt")) {
        for (const line of text.split("\n"))
          push(
            dependency(line.split(/[\s=<>~![]/)[0]),
            file.path,
            "Dependency",
          );
      } else {
        const { parse } = await import("@babel/parser");
        const ast = parse(text, {
          sourceType: "unambiguous",
          plugins: ["typescript", "jsx"],
        });
        for (const item of ast.program.body)
          if (item.type === "ImportDeclaration")
            push(
              dependency(item.source.value),
              file.path,
              "Import " + item.source.value,
            );
      }
    } catch {
      errors++;
    }
  }
  return {
    repo,
    items: [...map.values()],
    summary:
      files.length +
      " files · " +
      manifests.length +
      " manifests · " +
      code.length +
      " source samples" +
      (truncated ? " · Partial tree" : "") +
      (errors ? " · " + errors + " unreadable" : ""),
  };
}

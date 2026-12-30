// Assignment, primary learning resource, and a question to defend the implementation.
export const practice = new Map([
  [
    "TypeScript",
    [
      "Model job applications as a discriminated union. Reject invalid status transitions and test the allowed ones.",
      "https://www.typescriptlang.org/docs/handbook/intro.html",
      "Which invalid states can your type definitions prevent?",
    ],
  ],
  [
    "JavaScript",
    [
      "Build a debounced job search with cancellation. Test what happens when responses arrive in reverse order.",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
      "How would a slow response overwrite a newer result?",
    ],
  ],
  [
    "React",
    [
      "Create an accessible filterable job board. Keep selections across navigation and test empty and loading states.",
      "https://react.dev/learn",
      "Which values can you derive instead of storing in state?",
    ],
  ],
  [
    "Next.js",
    [
      "Create a job listing page and a dynamic detail route. Show how the UI handles missing and expired posts.",
      "https://nextjs.org/learn",
      "Which work belongs on the server, and why?",
    ],
  ],
  [
    "Python",
    [
      "Write a CLI that deduplicates a CSV of job postings, records malformed rows and tests edge cases.",
      "https://docs.python.org/3/tutorial/",
      "How would you process a file larger than available memory?",
    ],
  ],
  [
    "SQL",
    [
      "Design tables for jobs and applications. Use joins and a window function to rank interview rates by month.",
      "https://www.postgresql.org/docs/current/tutorial.html",
      "How do you prevent duplicate joins from inflating counts?",
    ],
  ],
  [
    "Docker",
    [
      "Package a small API with a multi-stage build. Run it as a non-root user and compare image sizes.",
      "https://docs.docker.com/get-started/",
      "How does the order of build steps affect caching?",
    ],
  ],
  [
    "Kubernetes",
    [
      "Deploy a local service with readiness checks. Roll out a broken image and demonstrate rollback.",
      "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
      "How do readiness and liveness probes differ?",
    ],
  ],
  [
    "CI/CD",
    [
      "Create a workflow that builds and tests every pull request. Show a failing test blocking a release.",
      "https://docs.github.com/en/actions",
      "How do you keep untrusted changes away from deployment credentials?",
    ],
  ],
  [
    "Playwright",
    [
      "Test a job application form on desktop and mobile. Cover validation errors and a successful submission.",
      "https://playwright.dev/docs/intro",
      "How do your tests wait for the UI without fixed delays?",
    ],
  ],
  [
    "Git",
    [
      "Create a feature branch, resolve a merge conflict and document how to revert one change safely.",
      "https://git-scm.com/book/en/v2",
      "When would you revert a commit on a shared branch?",
    ],
  ],
  [
    "Java",
    [
      "Build a typed job tracker with collection-based filtering, validation and unit tests for duplicates.",
      "https://dev.java/learn/",
      "How do equality and hashing influence your choice of collection?",
    ],
  ],
]);

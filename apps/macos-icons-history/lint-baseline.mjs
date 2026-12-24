// Rules from the shared ultracite setup that macos-icons-history does not meet yet,
// recorded on 2026-12-20 when every app moved to the same rules, and cut down when the shared code moved to packages/icon-history. Turn one back on by deleting its line and
// fixing what `vp lint` then reports; the count is how many errors it had. Rules in Oxlint's
// correctness category still show as warnings while listed here. Never add a rule to pass a change.

export const iconsBaseline = [
  "no-inline-comments", // 100
  "curly", // 34
  "typescript/no-unsafe-member-access", // 27
  "require-unicode-regexp", // 25
  "typescript/no-unsafe-argument", // 21
  "typescript/strict-boolean-expressions", // 14
  "typescript/no-unsafe-assignment", // 10
  "typescript/no-unsafe-call", // 9
  "typescript/no-unsafe-return", // 9
  "prefer-template", // 8
  "no-await-in-loop", // 7
  "unicorn/prefer-string-replace-all", // 7
  "typescript/consistent-type-definitions", // 3
  "unicorn/text-encoding-identifier-case", // 3
  "no-empty", // 3
  "unicorn/no-await-expression-member", // 2
  "typescript/promise-function-async", // 2
  "func-style", // 1
  "no-plusplus", // 1
  "typescript/no-non-null-assertion", // 1
  "no-nested-ternary", // 1
  "promise/prefer-catch", // 1
  "import/consistent-type-specifier-style", // 1
  "unicorn/prefer-import-meta-properties", // 1
  "unicorn/prefer-query-selector", // 1
  "typescript/prefer-string-starts-ends-with", // 1
  "unicorn/no-array-reverse", // 1
  "unicorn/prefer-string-starts-ends-with", // 1
  "unicorn/relative-url-style", // 1
];

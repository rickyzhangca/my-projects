// Rules from the shared ultracite setup that macos-icons-history does not meet yet,
// recorded on 2026-12-20 when every app moved to the same rules. Turn one
// back on by deleting its line and fixing what `vp lint` then reports; the
// count is how many errors it had. Rules in Oxlint's correctness category
// still show as warnings while listed here. Never add a rule to pass a change.

export const iconsBaseline = [
  "typescript/no-unsafe-member-access", // 277
  "curly", // 115
  "typescript/no-unsafe-assignment", // 79
  "typescript/no-unsafe-argument", // 74
  "no-inline-comments", // 46
  "typescript/strict-boolean-expressions", // 46
  "typescript/no-unsafe-call", // 43
  "require-unicode-regexp", // 42
  "typescript/no-unsafe-return", // 25
  "no-await-in-loop", // 22
  "typescript/no-confusing-void-expression", // 21
  "unicorn/prefer-string-replace-all", // 18
  "func-style", // 16
  "one-var", // 16
  "no-plusplus", // 13
  "no-use-before-define", // 11
  "prefer-template", // 10
  "unicorn/no-array-sort", // 10
  "sort-vars", // 9
  "typescript/consistent-type-definitions", // 9
  "typescript/no-non-null-assertion", // 8
  "unicorn/text-encoding-identifier-case", // 8
  "jsx-a11y/prefer-tag-over-role", // 6
  "unicorn/no-array-for-each", // 6
  "prefer-destructuring", // 5
  "unicorn/no-await-expression-member", // 5
  "no-nested-ternary", // 4
  "prefer-arrow-callback", // 4
  "promise/prefer-catch", // 4
  "typescript/consistent-return", // 4
  "typescript/promise-function-async", // 4
  "import/consistent-type-specifier-style", // 3
  "jsx-a11y/no-noninteractive-element-interactions", // 3
  "no-empty", // 3
  "no-shadow", // 3
  "unicorn/prefer-import-meta-properties", // 3
  "react/globals", // 2
  "typescript/strict-void-return", // 2
  "unicorn/no-array-reduce", // 2
  "unicorn/prefer-query-selector", // 2
  "unicorn/require-array-join-separator", // 2
  "jsx-a11y/click-events-have-key-events", // 1
  "jsx-a11y/interactive-supports-focus", // 1
  "jsx-a11y/no-noninteractive-element-to-interactive-role", // 1
  "no-negated-condition", // 1
  "no-redeclare", // 1
  "promise/catch-or-return", // 1
  "react/button-has-type", // 1
  "react/exhaustive-effect-dependencies", // 1
  "react/hook-use-state", // 1
  "typescript/no-unnecessary-type-conversion", // 1
  "typescript/no-unsafe-type-assertion", // 1
  "typescript/prefer-find", // 1
  "typescript/prefer-nullish-coalescing", // 1
  "typescript/prefer-string-starts-ends-with", // 1
  "unicorn/consistent-existence-index-check", // 1
  "unicorn/escape-case", // 1
  "unicorn/filename-case", // 1
  "unicorn/no-array-reverse", // 1
  "unicorn/no-negated-condition", // 1
  "unicorn/no-useless-undefined", // 1
  "unicorn/prefer-array-find", // 1
  "unicorn/prefer-at", // 1
  "unicorn/prefer-string-starts-ends-with", // 1
  "unicorn/relative-url-style", // 1
];

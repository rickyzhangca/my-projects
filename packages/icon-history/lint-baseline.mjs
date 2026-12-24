// Rules from the shared ultracite setup that packages/icon-history does not meet yet,
// moved here with the code from macos-icons-history. Turn one back on by deleting its line and
// fixing what `vp lint` then reports; the count is how many errors it had. Rules in Oxlint's
// correctness category still show as warnings while listed here. Never add a rule to pass a change.

export const iconHistoryBaseline = [
  "curly", // 104
  "no-inline-comments", // 68
  "func-style", // 45
  "typescript/strict-boolean-expressions", // 32
  "typescript/no-confusing-void-expression", // 30
  "import/consistent-type-specifier-style", // 28
  "one-var", // 16
  "typescript/consistent-type-definitions", // 14
  "typescript/consistent-return", // 14
  "sort-vars", // 12
  "require-unicode-regexp", // 10
  "unicorn/prefer-string-replace-all", // 9
  "typescript/no-non-null-assertion", // 8
  "no-use-before-define", // 7
  "prefer-arrow-callback", // 6
  "react/exhaustive-effect-dependencies", // 6
  "typescript/no-unsafe-type-assertion", // 6
  "jsx-a11y/prefer-tag-over-role", // 5
  "unicorn/no-array-for-each", // 5
  "prefer-destructuring", // 5
  "no-plusplus", // 3
  "unicorn/no-array-sort", // 3
  "unicorn/consistent-existence-index-check", // 3
  "typescript/promise-function-async", // 2
  "typescript/prefer-nullish-coalescing", // 2
  "typescript/no-unsafe-argument", // 1
  "unicorn/no-await-expression-member", // 1
  "promise/prefer-catch", // 1
  "jsx-a11y/no-noninteractive-element-interactions", // 1
  "typescript/strict-void-return", // 1
  "unicorn/prefer-query-selector", // 1
  "jsx-a11y/click-events-have-key-events", // 1
  "jsx-a11y/interactive-supports-focus", // 1
  "jsx-a11y/no-noninteractive-element-to-interactive-role", // 1
  "no-negated-condition", // 1
  "no-redeclare", // 1
  "promise/catch-or-return", // 1
  "react/button-has-type", // 1
  "react/hook-use-state", // 1
  "typescript/no-unnecessary-type-conversion", // 1
  "typescript/prefer-find", // 1
  "unicorn/escape-case", // 1
  "unicorn/no-array-reverse", // 1
  "unicorn/no-negated-condition", // 1
  "unicorn/no-useless-undefined", // 1
  "unicorn/prefer-array-find", // 1
];

// Rules from the shared ultracite setup that portfolio-v10 does not meet yet,
// counted on 2026-12-23. Turn one back on by deleting its line and fixing what
// `vp lint` then reports; the count is how many errors it had. Rules in
// Oxlint's correctness category still show as warnings while listed here.
// Never add a rule to pass a change.

export const portfolioBaseline = [
  "import/consistent-type-specifier-style", // 470
  "vitest/max-expects", // 416
  "typescript/strict-boolean-expressions", // 337
  "typescript/no-confusing-void-expression", // 333
  "typescript/promise-function-async", // 254
  "func-style", // 252
  "vitest/prefer-strict-equal", // 250
  "vitest/require-mock-type-parameters", // 242
  "typescript/no-unsafe-type-assertion", // 161
  "typescript/no-unsafe-member-access", // 160
  "vitest/prefer-to-be-truthy", // 150
  "typescript/strict-void-return", // 148
  "vitest/padding-around-test-blocks", // 132
  "vitest/prefer-to-be-falsy", // 124
  "vitest/require-top-level-describe", // 119
  "vitest/prefer-import-in-mock", // 100
  "typescript/consistent-return", // 98
  "no-await-in-loop", // 87
  "typescript/no-unsafe-assignment", // 87
  "typescript/no-unsafe-call", // 84
  "unicorn/prefer-dom-node-dataset", // 74
  "unicorn/no-useless-undefined", // 69
  "react/refs", // 61
  "promise/avoid-new", // 58
  "unicorn/no-await-expression-member", // 55
  "unicorn/consistent-function-scoping", // 54
  "vitest/consistent-test-filename", // 53
  "react/hook-use-state", // 46
  "vitest/consistent-test-it", // 43
  "promise/always-return", // 41
  "promise/prefer-await-to-callbacks", // 41
  "vitest/no-conditional-expect", // 36
  "typescript/unbound-method", // 33
  "no-inline-comments", // 31
  "typescript/prefer-nullish-coalescing", // 28
  "unicorn/no-array-sort", // 28
  "unicorn/prefer-number-coercion", // 28
  "react/immutability", // 27
  "react/exhaustive-deps", // 26
  "vitest/prefer-mock-return-shorthand", // 26
  "prefer-destructuring", // 25
  "no-promise-executor-return", // 24
  "unicorn/no-array-for-each", // 24
  "unicorn/prefer-spread", // 23
  "func-names", // 21
  "react/jsx-handler-names", // 20
  "react/memo-dependencies", // 19
  "react/set-state-in-effect", // 18
  "typescript/non-nullable-type-assertion-style", // 18
  "typescript/no-unsafe-return", // 15
  "vitest/prefer-called-with", // 15
  "no-bitwise", // 14
  "no-use-before-define", // 14
  "typescript/no-unnecessary-type-assertion", // 14
  "typescript/no-unsafe-argument", // 14
  "unicorn/import-style", // 14
  "typescript/consistent-type-imports", // 12
  "unicorn/no-unreadable-array-destructuring", // 10
  "jsx-a11y/prefer-tag-over-role", // 9
  "promise/prefer-catch", // 9
  "node/callback-return", // 8
  "promise/catch-or-return", // 8
  "react/exhaustive-effect-dependencies", // 8
  "unicorn/prefer-code-point", // 7
  "react/todo", // 6
  "import/no-mutable-exports", // 5
  "react/jsx-no-constructed-context-values", // 5
  "unicorn/no-array-reduce", // 5
  "unicorn/prefer-add-event-listener", // 4
  "vitest/expect-expect", // 4
];

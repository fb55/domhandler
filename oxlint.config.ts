import { builtinModules } from "node:module";
import { defineConfig, type OxlintConfig } from "oxlint";
import manifest from "./package.json" with { type: "json" };

const runtimePackages = Object.keys(manifest.dependencies);
const toolingPackages = Object.keys(manifest.devDependencies);

/**
 * Rules turned off (each group says why they do not fit this code).
 *
 * @param rules The names of the rules.
 * @returns The rules, each turned off.
 */
const off = (...rules: string[]): Record<string, "off"> =>
    Object.fromEntries(rules.map((rule) => [rule, "off"]));

const config: OxlintConfig = defineConfig({
    plugins: [
        "eslint",
        "typescript",
        "unicorn",
        "oxc",
        "import",
        "jsdoc",
        "node",
        "promise",
        "vitest",
    ],
    // Enable these categories broadly and opt in to restriction rules individually.
    categories: {
        correctness: "error",
        suspicious: "error",
        pedantic: "error",
        perf: "error",
        style: "error",
    },
    options: { typeAware: true, reportUnusedDisableDirectives: "error" },
    ignorePatterns: ["coverage/", "dist/", "docs/", "src/__fixtures__/"],
    rules: {
        "no-restricted-imports": [
            "error",
            {
                patterns: [
                    {
                        group: [
                            "**",
                            "!./**",
                            "!../**",
                            "!node:*{,/**}",
                            ...[
                                ...builtinModules,
                                ...runtimePackages,
                                ...toolingPackages,
                            ].map((name) => `!${name}{,/**}`),
                        ],
                        message:
                            "Declare tooling dependencies in package.json before importing them.",
                    },
                ],
            },
        ],
        eqeqeq: ["error", "smart"],
        "one-var": ["error", "never"],
        "func-style": ["error", "declaration", { allowArrowFunctions: true }],
        "prefer-arrow-callback": ["error", { allowNamedFunctions: true }],
        "prefer-destructuring": ["error", { object: true, array: false }],
        "capitalized-comments": [
            "error",
            "always",
            // (Lines continuing a comment continue its sentence.)
            { ignorePattern: "oxfmt-ignore", ignoreConsecutiveComments: true },
        ],
        yoda: ["error", "never"],
        curly: ["error", "multi-line"],
        "no-unused-vars": [
            "error",
            { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "typescript/no-unnecessary-condition": "error",
        "vitest/consistent-test-filename": [
            "error",
            { pattern: String.raw`\.spec\.ts$` },
        ],
        "vitest/consistent-test-it": ["error", { fn: "it" }],
        "unicorn/numeric-separators-style": [
            "error",
            { hexadecimal: { onlyIfContainsSeparator: true } },
        ],
        "typescript/explicit-member-accessibility": [
            "error",
            { accessibility: "no-public" },
        ],
        "typescript/explicit-function-return-type": [
            "error",
            { allowExpressions: true },
        ],
        "typescript/no-confusing-void-expression": [
            "error",
            { ignoreArrowShorthand: true },
        ],
        "typescript/switch-exhaustiveness-check": [
            "error",
            { considerDefaultExhaustiveForUnions: true },
        ],
        "vitest/prefer-lowercase-title": ["error", { ignore: ["describe"] }],

        // Opt in to individual restriction rules.
        "no-alert": "error",
        "no-console": "error",
        "no-div-regex": "error",
        "no-empty": "error",
        "no-empty-function": "error",
        "no-implicit-globals": "error",
        "no-proto": "error",
        "no-regex-spaces": "error",
        "no-restricted-globals": "error",
        "no-restricted-properties": "error",
        "no-sequences": "error",
        "no-var": "error",
        "no-void": "error",
        "unicode-bom": "error",
        "import/extensions": "error",
        "import/no-amd": "error",
        "import/no-commonjs": "error",
        "import/no-cycle": "error",
        "import/no-dynamic-require": "error",
        "import/no-webpack-loader-syntax": "error",
        "import/unambiguous": "error",
        "jsdoc/check-access": "error",
        "node/handle-callback-err": "error",
        "node/no-new-require": "error",
        "node/no-path-concat": "error",
        "node/no-process-env": "error",
        "oxc/bad-bitwise-operator": "error",
        "oxc/no-barrel-file": "error",
        "promise/catch-or-return": "error",
        "promise/spec-only": "error",
        "typescript/explicit-module-boundary-types": "error",
        "typescript/no-dynamic-delete": "error",
        "typescript/no-empty-object-type": "error",
        "typescript/no-explicit-any": "error",
        "typescript/no-import-type-side-effects": "error",
        "typescript/no-invalid-void-type": "error",
        "typescript/no-namespace": "error",
        "typescript/no-require-imports": "error",
        "typescript/no-restricted-types": "error",
        "typescript/no-var-requires": "error",
        "typescript/prefer-literal-enum-member": "error",
        "typescript/use-unknown-in-catch-callback-variable": "error",
        "unicorn/no-abusive-eslint-disable": "error",
        "unicorn/no-anonymous-default-export": "error",
        "unicorn/no-array-for-each": "error",
        "unicorn/no-document-cookie": "error",
        "unicorn/no-length-as-slice-end": "error",
        "unicorn/no-magic-array-flat-depth": "error",
        "unicorn/no-process-exit": "error",
        "unicorn/prefer-modern-math-apis": "error",
        "unicorn/prefer-module": "error",
        "unicorn/prefer-node-protocol": "error",
        "unicorn/prefer-number-properties": "error",

        // DOM node type IDs are standardized numbers, and T is a conventional type parameter.
        ...off("no-magic-numbers", "id-length"),
        // Node APIs use null for absent links and accept undefined for optional inputs.
        ...off("unicorn/no-null", "unicorn/no-useless-undefined"),
        // Modern syntax and the runtime's features are fine.
        ...off(
            "no-continue",
            "no-ternary",
            "no-nested-ternary",
            "unicorn/no-nested-ternary",
            "no-await-in-loop",
            "promise/avoid-new",
            "promise/prefer-await-to-then",
            "node/no-sync",
            "import/no-nodejs-modules",
        ),
        // Async functions without `await` return their values and errors as promises.
        ...off("require-await", "typescript/require-await"),
        // Sizes, and orders that do not follow the code's structure.
        ...off(
            "max-params",
            "max-statements",
            "max-lines",
            "max-lines-per-function",
            "max-classes-per-file",
            "unicorn/max-nested-calls",
            "sort-keys",
            "no-inline-comments",
            "init-declarations",
        ),
        // Keep the existing import and export order and module structure.
        ...off(
            "sort-imports",
            "import/consistent-type-specifier-style",
            "import/no-named-export",
            "import/prefer-default-export",
            "import/group-exports",
            "import/exports-last",
        ),
        // TypeScript has the types (and infers them for readonly values and assertions).
        ...off(
            "jsdoc/require-param-type",
            "jsdoc/require-returns-type",
            "jsdoc/require-yields-type",
            "jsdoc/require-throws-type",
            "typescript/prefer-readonly-parameter-types",
            "typescript/no-unsafe-type-assertion",
        ),
        // Method signatures, mapped types, `{}` and type aliases are chosen for how they check and infer.
        ...off(
            "typescript/method-signature-style",
            "typescript/consistent-indexed-object-style",
            "typescript/consistent-type-definitions",
            "typescript/ban-types",
            "no-redeclare",
        ),
        // Tests import their APIs explicitly and check exact values.
        ...off(
            "vitest/prefer-expect-assertions",
            "vitest/no-importing-vitest-globals",
            "vitest/require-hook",
            "vitest/max-expects",
            "vitest/prefer-to-be-truthy",
            "vitest/prefer-to-be-falsy",
        ),
    },
    overrides: [
        {
            // Published modules run in browsers.
            files: ["src/**/*.ts"],
            excludeFiles: ["**/*.spec.ts"],
            rules: {
                "import/no-nodejs-modules": "error",
                "no-restricted-imports": [
                    "error",
                    {
                        patterns: [
                            // Check test paths before allowing relative imports.
                            {
                                regex: String.raw`(?:^|/)(?:__fixtures__|__snapshots__|__tests__|tests?)(?:/|$)|\.(?:spec|test)(?:\.[cm]?[jt]sx?)?$`,
                                message:
                                    "Published modules must not import tests or fixtures.",
                            },
                            {
                                group: [
                                    "**",
                                    "!./**",
                                    "!../**",
                                    ...runtimePackages.map(
                                        (name) => `!${name}{,/**}`,
                                    ),
                                ],
                                message:
                                    "Published modules may import only runtime dependencies and relative modules.",
                            },
                        ],
                    },
                ],
                // Keep indexed sibling lookup in parser and traversal hot paths.
                ...off("unicorn/prefer-at"),
            },
        },
        {
            files: ["src/index.ts"],
            rules: {
                // Omitted and false parser options mean the same.
                "typescript/strict-boolean-expressions": [
                    "error",
                    { allowNullableBoolean: true },
                ],
            },
        },
        {
            files: ["src/node.ts"],
            rules: {
                // Preserve DOM-compatible prototype getters and their existing API docs.
                ...off(
                    "typescript/class-literal-property-style",
                    "jsdoc/require-returns",
                ),
            },
        },
        {
            // A namespace keeps node constructors and predicates together in tests.
            files: ["src/node.spec.ts"],
            rules: off("import/no-namespace"),
        },
        {
            // The recursive comparison asserts primitives and object properties separately.
            files: ["src/index.spec.ts"],
            rules: {
                ...off("vitest/no-conditional-expect"),
                "vitest/expect-expect": [
                    "error",
                    { assertFunctionNames: ["expect", "compare"] },
                ],
            },
        },
    ],
});

export default config;

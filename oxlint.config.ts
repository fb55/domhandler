import { builtinModules } from "node:module";

import { defineConfig, type OxlintConfig } from "oxlint";

import manifest from "./package.json" with { type: "json" };

const runtimePackages = Object.keys(manifest.dependencies);
const toolingPackages = Object.keys(manifest.devDependencies);

/**
 * Rules turned off (each group says why they do not fit this code).
 *
 * @param rules - The names of the rules.
 * @returns The rules, each turned off.
 */
function off(...rules: string[]): Record<string, "off"> {
    return Object.fromEntries(rules.map((rule) => [rule, "off"]));
}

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
        "func-style": ["error", "declaration", { allowTypeAnnotation: true }],
        // Contradicts func-style, which asks for declarations. In a module, one in a block is scoped to that block.
        "no-inner-declarations": [
            "error",
            "functions",
            { blockScopedFunctions: "allow" },
        ],
        "prefer-destructuring": ["error", { object: true, array: false }],
        yoda: ["error", "never"],
        curly: ["error", "multi-line"],
        "no-unused-vars": [
            "error",
            { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "typescript/no-unnecessary-condition": "error",
        "typescript/class-literal-property-style": ["error", "getters"],
        // Getter summaries describe the value they expose.
        "jsdoc/require-returns": ["error", { checkGetters: false }],
        "vitest/consistent-test-filename": [
            "error",
            { pattern: String.raw`\.spec\.ts$` },
        ],
        "vitest/consistent-test-it": ["error", { fn: "it" }],
        "typescript/explicit-member-accessibility": [
            "error",
            { accessibility: "no-public" },
        ],
        "typescript/explicit-function-return-type": "error",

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
        "typescript/no-non-null-assertion": "error",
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
        // Contradicts oxfmt, which removes the parentheses this rule asks for.
        ...off("unicorn/no-nested-ternary"),
        // Node APIs use null for absent links.
        ...off("unicorn/no-null"),
        // Modern syntax and the runtime's features are fine.
        ...off("no-ternary", "import/no-nodejs-modules"),
        // Sizes, and orders that do not follow the code's structure.
        ...off("max-statements", "sort-keys"),
        // Let the formatter sort imports and keep the existing module structure.
        ...off(
            "sort-imports",
            "import/consistent-type-specifier-style",
            "import/no-named-export",
            "import/group-exports",
            "import/exports-last",
        ),
        // TypeScript supplies the JSDoc types, and mutable inputs are supported.
        ...off(
            "jsdoc/require-param-type",
            "jsdoc/require-returns-type",
            "typescript/prefer-readonly-parameter-types",
        ),
        // A test can check many properties, and does not have to count its assertions.
        ...off("vitest/prefer-expect-assertions", "vitest/max-expects"),
        ...off(
            // Contradicts vitest/prefer-importing-vitest-globals.
            "vitest/no-importing-vitest-globals",
            // Contradict vitest/prefer-strict-boolean-matchers.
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
    ],
});

export default config;

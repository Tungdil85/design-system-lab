import nx from "@nx/eslint-plugin";

const eslintConfig = [
    ...nx.configs["flat/base"],
    ...nx.configs["flat/typescript"],
    ...nx.configs["flat/javascript"],
    {
        ignores: [
            "**/dist",
            "**/out-tsc"
        ]
    },
    {
        files: [
            "**/*.ts",
            "**/*.tsx",
            "**/*.js",
            "**/*.jsx"
        ],
        rules: {
            "@nx/enforce-module-boundaries": [
                "error",
                {
                    enforceBuildableLibDependency: true,
                    allow: [
                        "^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$"
                    ],
                    depConstraints: [
                        // --- Domaines (scope) : le partagé ne connaît jamais le métier ---
                        { sourceTag: "scope:shared", onlyDependOnLibsWithTags: ["scope:shared"] },
                        { sourceTag: "scope:event-hub", onlyDependOnLibsWithTags: ["scope:event-hub", "scope:shared"] },

                        // --- Rôles (type) : les dépendances vont toujours vers le bas ---
                        { sourceTag: "type:app", onlyDependOnLibsWithTags: ["type:ui"] },
                        { sourceTag: "type:ui", onlyDependOnLibsWithTags: ["type:ui"] },
                        { sourceTag: "type:e2e", onlyDependOnLibsWithTags: [] }
                    ]
                }
            ]
        }
    },
    {
        files: [
            "**/*.ts",
            "**/*.tsx",
            "**/*.cts",
            "**/*.mts",
            "**/*.js",
            "**/*.jsx",
            "**/*.cjs",
            "**/*.mjs"
        ],
        // Override or add rules here
        rules: {}
    }
];

export default eslintConfig;

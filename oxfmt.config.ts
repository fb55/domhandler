import { defineConfig, type OxfmtConfig } from "oxfmt";

const config: OxfmtConfig = defineConfig({
    printWidth: 80,
    tabWidth: 4,
    sortImports: false,
    sortPackageJson: true,
});

export default config;

/** Shared constants for the style audit pipeline. */
export const SOURCE_ROOTS = [
	"apps",
	"packages",
	"scripts",
];

export const CODE_EXTENSIONS = new Set([
	".ts",
	".tsx",
	".js",
	".jsx",
	".mjs",
	".cjs",
]);

export const IGNORED_DIRECTORIES = new Set([
	".git",
	".pnpm-store",
	".scannerwork",
	".sonarlint",
	"node_modules",
	"dist",
	"dist-tests",
	"build",
	"coverage",
	"generated",
	"target",
]);

export const IGNORED_FILES = new Set(["style_audit.mjs"]);

export const HARD_LINE_LIMIT = 300;
export const MIN_TYPE_COVERAGE_PERCENT = 90;

export const AUDIT_SELF_PATH = "scripts/style_audit.mjs";

export const TYPE_COVERAGE_CHECKS = [
	{
		label: "bartleby app strict",
		project: "apps/bartleby/desktop/tsconfig.json",
	},
	{
		label: "shared frontend strict",
		project: "apps/bartleby/frontend/tsconfig.json",
	},
	{
		label: "website strict",
		project: "apps/bartleby/website/tsconfig.json",
	},
];

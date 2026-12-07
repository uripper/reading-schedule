/** Regression tests for the style audit. */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { analyzeFiles } from "./style_audit/analysis.mjs";
import {
	extractNodeTestPaths,
	extractCoverageReportLines,
	parseNodeCoverageSummary,
} from "./style_audit/coverage.mjs";
import { countCodeLines } from "./style_audit/line_rules.mjs";
import { buildAuditOutcome } from "./style_audit/report.mjs";

const PASSING_TYPE_COVERAGE = {
	entries: [],
	failures: [],
	hits: [],
	totalCorrectCount: 100,
	totalCount: 100,
	totalUncovered: 0,
};

const PASSING_EXECUTION_COVERAGE = {
	failures: [],
	reportLines: [],
	status: 0,
	summary: {
		branchPercent: "80.00",
		functionPercent: "80.00",
		linePercent: "80.00",
		testsCount: 1,
	},
};

/** Audits one temporary source file and returns the blocking failures. */
const failuresFor = (context, fileName, content) => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "style-audit-"));
	context.after(() => fs.rmSync(directory, { recursive: true }));
	const filePath = path.join(directory, fileName);
	fs.writeFileSync(filePath, content);
	return buildAuditOutcome(
		analyzeFiles([filePath]),
		PASSING_TYPE_COVERAGE,
		PASSING_EXECUTION_COVERAGE,
	).failures;
};

test("accepts a small undocumented module that owns its types", (context) => {
	const content = "export interface Goal { pages: number }\nexport function goal() {}\n";
	assert.deepEqual(failuresFor(context, "goal.ts", content), []);
});

test("accepts files up to the line limit and rejects longer ones", (context) => {
	const line = "work();\n";
	assert.deepEqual(failuresFor(context, "fits.ts", line.repeat(300)), []);
	assert.deepEqual(failuresFor(context, "long.ts", line.repeat(301)), [
		"Files over 300 lines: 1",
	]);
});

test("rejects low type coverage", () => {
	const { failures } = buildAuditOutcome(
		analyzeFiles([]),
		{ ...PASSING_TYPE_COVERAGE, totalCorrectCount: 50 },
		PASSING_EXECUTION_COVERAGE,
	);
	assert.deepEqual(failures, ["Type coverage below 90%: 50.00%"]);
});

test("counts code lines without blanks or comments", () => {
	const content = "/* one\n two */\n\n// three\nfirst();\nsecond(); // four\n";
	assert.equal(countCodeLines(content), 2);
});

test("extractNodeTestPaths preserves the curated Node test list", () => {
	assert.deepEqual(
		extractNodeTestPaths(
			"node --test tests/book-lookup-helpers.test.mjs tests/state-recover.test.mjs",
		),
		[
			"tests/book-lookup-helpers.test.mjs",
			"tests/state-recover.test.mjs",
		],
	);
});

test("extractCoverageReportLines keeps only the coverage block", () => {
	assert.deepEqual(
		extractCoverageReportLines(
			"hello\nℹ start of coverage report\nℹ all files | 65.52 | 100.00 | 14.29 | \nℹ end of coverage report\nbye",
		),
		[
			"ℹ start of coverage report",
			"ℹ all files | 65.52 | 100.00 | 14.29 | ",
			"ℹ end of coverage report",
		],
	);
});

test("parseNodeCoverageSummary reads the Node coverage totals", () => {
	assert.deepEqual(
		parseNodeCoverageSummary(
			"ℹ tests 18\nℹ start of coverage report\nℹ all files | 65.52 | 100.00 | 14.29 | \nℹ end of coverage report",
		),
		{
			branchPercent: "100.00",
			functionPercent: "14.29",
			linePercent: "65.52",
			testsCount: 18,
		},
	);
});

/** Reporting helpers for style audit output and failures. */
import { HARD_LINE_LIMIT, MIN_TYPE_COVERAGE_PERCENT } from "./config.mjs";
import {
	formatTypeCoveragePercent,
	numericCoveragePercent,
} from "./coverage.mjs";

const writeSection = (title, entries) => {
	process.stdout.write(`\n${title}: ${entries.length}\n`);
	for (const entry of entries) {
		process.stdout.write(`- ${entry.path} (${entry.lines} lines)\n`);
	}
};

const writeHitSection = (title, hits) => {
	process.stdout.write(`\n${title}: ${hits.length}\n`);
	for (const hit of hits) {
		process.stdout.write(`- ${hit}\n`);
	}
};

const writeTextSection = (title, lines) => {
	if (lines.length === 0) {
		return;
	}

	process.stdout.write(`\n${title}\n`);
	for (const line of lines) {
		process.stdout.write(`${line}\n`);
	}
};

const addFailure = (failures, condition, message) => {
	if (condition) {
		failures.push(message);
	}
};

const buildSummaryLines = (
	analysis,
	typeCoverageAudit,
	executionCoverageAudit,
) => {
	const summaryLines = [
		`Files over ${HARD_LINE_LIMIT} lines: ${analysis.overHardLimit.length}`,
	];

	if (typeCoverageAudit.failures.length === 0) {
		summaryLines.push(
			`Type coverage: ${formatTypeCoveragePercent(typeCoverageAudit.totalCorrectCount, typeCoverageAudit.totalCount)}% (${typeCoverageAudit.totalUncovered} uncovered across ${typeCoverageAudit.entries.length} targets)`,
		);
	} else {
		summaryLines.push(
			`Type coverage: ${typeCoverageAudit.failures.length} coverage command failures`,
		);
	}

	if (executionCoverageAudit.summary === null) {
		summaryLines.push(
			`Desktop frontend node test execution coverage: ${executionCoverageAudit.failures.length} coverage command failures`,
		);
	} else {
		let statusNote = "";
		if (executionCoverageAudit.status !== null && executionCoverageAudit.status !== 0) {
			statusNote = ` (command exited with status ${executionCoverageAudit.status})`;
		}

		summaryLines.push(
			`Desktop frontend node test execution coverage: ${executionCoverageAudit.summary.testsCount} tests, ${executionCoverageAudit.summary.linePercent}% line, ${executionCoverageAudit.summary.branchPercent}% branch, ${executionCoverageAudit.summary.functionPercent}% funcs${statusNote}`,
		);
	}

	return summaryLines;
};

const buildFailureMessages = (
	analysis,
	typeCoverageAudit,
	executionCoverageAudit,
) => {
	const failures = [];
	const typeCoveragePercent = numericCoveragePercent(
		typeCoverageAudit.totalCorrectCount,
		typeCoverageAudit.totalCount,
	);

	addFailure(
		failures,
		analysis.overHardLimit.length > 0,
		`Files over ${HARD_LINE_LIMIT} lines: ${analysis.overHardLimit.length}`,
	);
	failures.push(...typeCoverageAudit.failures);
	if (typeCoverageAudit.failures.length === 0) {
		addFailure(
			failures,
			typeCoveragePercent < MIN_TYPE_COVERAGE_PERCENT,
			`Type coverage below ${MIN_TYPE_COVERAGE_PERCENT}%: ${formatTypeCoveragePercent(typeCoverageAudit.totalCorrectCount, typeCoverageAudit.totalCount)}%`,
		);
	}
	failures.push(...executionCoverageAudit.failures);

	return failures;
};

export const buildAuditOutcome = (
	analysis,
	typeCoverageAudit,
	executionCoverageAudit,
) => {
	return {
		failures: buildFailureMessages(
			analysis,
			typeCoverageAudit,
			executionCoverageAudit,
		),
		summaryLines: buildSummaryLines(
			analysis,
			typeCoverageAudit,
			executionCoverageAudit,
		),
	};
};

export const printAuditReport = (
	analysis,
	typeCoverageAudit,
	executionCoverageAudit,
	outcome,
) => {
	process.stdout.write("Style audit report\n");
	process.stdout.write(`Analyzed files: ${analysis.analyzed}\n`);

	writeSection(`Files over ${HARD_LINE_LIMIT} lines`, analysis.overHardLimit);
	writeHitSection("Type coverage", typeCoverageAudit.hits);
	writeTextSection(
		"Desktop frontend node test execution coverage report",
		executionCoverageAudit.reportLines,
	);

	if (outcome.failures.length > 0) {
		process.stderr.write("\nAudit failed:\n");
		for (const summaryLine of outcome.summaryLines) {
			process.stderr.write(`- ${summaryLine}\n`);
		}
		process.stderr.write("\nBlocking failures:\n");
		for (const failure of outcome.failures) {
			process.stderr.write(`- ${failure}\n`);
		}
		return;
	}

	process.stdout.write("\nAudit passed.\n");
};

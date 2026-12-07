/** File-by-file analysis for the style audit. */
import fs from "node:fs";

import { HARD_LINE_LIMIT } from "./config.mjs";
import { countCodeLines, sortByLinesDescending } from "./line_rules.mjs";
import {
	isTypeDirectoryPath,
	shouldSkipFile,
	toRelative,
} from "./path_rules.mjs";

const processFile = (state, filePath) => {
	const relativePath = toRelative(filePath);
	if (shouldSkipFile(relativePath)) {
		return;
	}

	state.analyzed += 1;
	if (isTypeDirectoryPath(relativePath)) {
		return;
	}

	const lines = countCodeLines(fs.readFileSync(filePath, "utf8"));
	if (lines > HARD_LINE_LIMIT) {
		state.overHardLimit.push({ lines, path: relativePath });
	}
};

export const analyzeFiles = (filePaths) => {
	const state = { analyzed: 0, overHardLimit: [] };

	for (const filePath of filePaths) {
		processFile(state, filePath);
	}

	sortByLinesDescending(state.overHardLimit);
	return state;
};

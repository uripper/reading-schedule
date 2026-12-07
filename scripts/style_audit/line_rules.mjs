/** Line-count helpers for the style audit. */

const stripCommentsForLine = (rawLine, state) => {
	let line = rawLine;

	while (state.inBlockComment) {
		const endIndex = line.indexOf("*/");
		if (endIndex < 0) {
			return "";
		}
		line = line.slice(endIndex + 2);
		state.inBlockComment = false;
	}

	let output = "";
	let cursor = 0;

	while (cursor < line.length) {
		const blockStart = line.indexOf("/*", cursor);
		const lineCommentStart = line.indexOf("//", cursor);

		if (blockStart < 0 && lineCommentStart < 0) {
			output += line.slice(cursor);
			break;
		}

		if (
			lineCommentStart >= 0 &&
			(blockStart < 0 || lineCommentStart < blockStart)
		) {
			output += line.slice(cursor, lineCommentStart);
			break;
		}

		output += line.slice(cursor, blockStart);
		const blockEnd = line.indexOf("*/", blockStart + 2);
		if (blockEnd < 0) {
			state.inBlockComment = true;
			break;
		}
		cursor = blockEnd + 2;
	}

	return output;
};

export const countCodeLines = (content) => {
	const state = { inBlockComment: false };
	let count = 0;

	for (const rawLine of content.split(/\r?\n/)) {
		if (stripCommentsForLine(rawLine, state).trim().length > 0) {
			count += 1;
		}
	}

	return count;
};

const compareByLinesDescending = (left, right) => {
	if (left.lines > right.lines) {
		return -1;
	}
	if (left.lines < right.lines) {
		return 1;
	}
	return left.path.localeCompare(right.path);
};

export const sortByLinesDescending = (entries) => {
	entries.sort(compareByLinesDescending);
};

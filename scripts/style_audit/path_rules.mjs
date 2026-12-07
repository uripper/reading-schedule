/** Path classification helpers for style audits. */
import path from "node:path";

import { AUDIT_SELF_PATH } from "./config.mjs";

export const toRelative = (filePath) => {
	return path.relative(process.cwd(), filePath).split(path.sep).join("/");
};

export const shouldSkipFile = (relativePath) => {
	return relativePath === AUDIT_SELF_PATH;
};

export const isTypeDirectoryPath = (relativePath) => {
	return relativePath.split("/").some((segment) => {
		return segment === "types" || segment.startsWith("types_");
	});
};

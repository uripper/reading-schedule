import { foldCollectionName } from "./books/collection.ts";

const APOSTROPHES = /[\u2018\u2019\u02bc]/gu;

/** Drops case, accents, and curly apostrophes, which readers rarely type. */
function foldedText(text: string | null | undefined): string {
    return foldCollectionName(String(text ?? "")).replaceAll(APOSTROPHES, "'");
}

/**
 * Normalizes title-filter query text for substring matching.
 * @param query - User-entered filter query.
 * @returns Trimmed query text without case, accents, or curly apostrophes.
 */
export function normalizeTitleFilterQuery(
    query: string | null | undefined,
): string {
    return foldedText(query).trim();
}

/**
 * Checks whether any candidate field contains a pre-normalized query substring.
 * @param fields - Candidate text fields to test.
 * @param normalizedQuery - Query text already normalized for matching.
 * @returns `true` when query is empty or any field contains the query substring.
 */
export function anyFieldMatchesNormalizedQuery(
    fields: ReadonlyArray<string | null | undefined>,
    normalizedQuery: string,
): boolean {
    if (normalizedQuery === "") {
        return true;
    }
    for (const FIELD of fields) {
        const NORMALIZED_FIELD = foldedText(FIELD);
        if (NORMALIZED_FIELD.includes(normalizedQuery)) {
            return true;
        }
    }
    return false;
}

/**
 * Checks whether every whitespace-separated keyword appears in some field.
 * @param fields - Candidate text fields to test.
 * @param normalizedQuery - Query text already normalized for matching.
 * @returns `true` when query is empty or each keyword matches at least one field.
 */
export function allKeywordsMatchFields(
    fields: ReadonlyArray<string | null | undefined>,
    normalizedQuery: string,
): boolean {
    const KEYWORDS = normalizedQuery.split(/\s+/u).filter((word) => {
        return word !== "";
    });
    return KEYWORDS.every((keyword) => {
        return anyFieldMatchesNormalizedQuery(fields, keyword);
    });
}

/** Numbers with their units, in words: "1 day", "3 weeks". */
export const plural = (count: number, unit: string): string =>
    `${count} ${unit}${count === 1 ? "" : "s"}`;

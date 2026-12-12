/** The colors a habit can turn when done: a handful that keep a finished card readable and stand apart from the app's plum. */
export const COLORS: readonly (readonly [name: string, hex: string])[] = [
    ["Blue", "#2f5f8a"],
    ["Teal", "#246b61"],
    ["Pink", "#8a3f6b"],
    ["Coral", "#a3473a"],
    ["Amber", "#8a5a1f"],
    ["Olive", "#5a6b24"],
    ["Slate", "#4a5560"],
];
export const DEFAULT_COLOR = "#2f5f8a";

/** Whether `color` is one the app offers; anything else (an old custom color) isn't shown. */
export const isHabitColor = (color: string): boolean =>
    color === "#5b4a8a" || COLORS.some(([, hex]) => hex === color);

import pluralize from "pluralize";

// Measurement symbols keep the same form for every quantity.
const symbols = new Set(
    "s sec secs min mins h hr hrs mm cm m km in ft yd mi mg g kg lb lbs oz ml cl l cal kcal kj bpm hz ms".split(
        " ",
    ),
);
for (const noun of ["calorie", "cookie", "smoothie"]) {
    pluralize.addIrregularRule(noun, noun + "s");
}
pluralize.addUncountableRule("water");

/** Inflect the noun before a qualifier, e.g. "sets of push-ups". */
export function countUnit(unit: string, value: number): string {
    const split = unit.search(
        /\s+(?:of|around|in|on|at|with|for|per|to|from|through)\s+/iu,
    );
    const head = split < 0 ? unit : unit.slice(0, split);
    const tail = unit.slice(head.length);
    const noun = head.match(/(?:^|\s)([a-z-]+)$/iu)?.[1];
    if (!noun || symbols.has(noun.toLowerCase())) {
        return unit;
    }
    return head.slice(0, -noun.length) + pluralize(noun, value) + tail;
}

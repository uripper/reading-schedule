import { expect, it } from "vite-plus/test";
import { countUnit } from "../src/count-unit.ts";

it.each([
    ["thing", "things"],
    ["rep", "reps"],
    ["push-up", "push-ups"],
    ["burpee", "burpees"],
    ["glass", "glasses"],
    ["story", "stories"],
    ["calorie", "calories"],
    ["cookie", "cookies"],
    ["smoothie", "smoothies"],
    ["tooth", "teeth"],
    ["foot", "feet"],
    ["page of reading", "pages of reading"],
    ["glass of water", "glasses of water"],
    ["lap around the track", "laps around the track"],
    ["practice problem", "practice problems"],
    ["set of push-ups", "sets of push-ups"],
    ["flight of stairs", "flights of stairs"],
])("formats %s in either stored form", (singular, plural) => {
    for (const unit of [singular, plural]) {
        expect(countUnit(unit, 0)).toBe(plural);
        expect(countUnit(unit, 1)).toBe(singular);
        expect(countUnit(unit, 3)).toBe(plural);
    }
});

it.each([
    "",
    "kg",
    "km",
    "mL",
    "min",
    "lbs",
    "oz",
    "fl oz",
    "km/h",
    "%",
    "水",
    "water",
    "equipment",
    "fish",
])("keeps %s unchanged", (unit) => {
    expect(countUnit(unit, 1)).toBe(unit);
    expect(countUnit(unit, 3)).toBe(unit);
});

/** The Today screen: today's due habits as a checklist, and the form that adds one. */
import type { Backup } from "@oblomov/domain/backup";
import { newHabit } from "@oblomov/domain/habit";
import { setCheck } from "@oblomov/domain/log";
import { doneOn } from "@oblomov/domain/progress";
import { isDue } from "@oblomov/domain/schedule";
import type { DateKey, Habit } from "@oblomov/domain/types";
import { loadState, saveState } from "./saved-state.ts";

export interface TodaySetup {
    readonly root: Document;
    readonly storage: Storage;
    readonly today: DateKey;
    readonly newId: () => string;
}

function element<T extends Element>(root: ParentNode, selector: string): T {
    const FOUND = root.querySelector<T>(selector);
    if (!FOUND) {
        throw new Error(`Today is missing ${selector}.`);
    }
    return FOUND;
}

const sentence = (text: string) =>
    `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;

/** "After I brush my teeth, I will floss one tooth." The anchor is left out when there isn't one. */
function recipe(habit: Habit): string {
    const TINY = habit.levels[0]?.label ?? habit.name;
    if (habit.anchor === "") {
        return sentence(TINY);
    }
    return sentence(`after I ${habit.anchor}, I will ${TINY}`);
}

function habitRow(
    habit: Habit,
    isDone: boolean,
    document: Document,
): HTMLLIElement {
    const ROW = document.createElement("li");
    ROW.className = "list-row habit-row";
    const BOX = document.createElement("input");
    BOX.type = "checkbox";
    BOX.id = `done-${habit.id}`;
    BOX.checked = isDone;
    BOX.dataset.habitId = habit.id;
    BOX.setAttribute("aria-describedby", `recipe-${habit.id}`);
    const TEXT = document.createElement("div");
    TEXT.className = "habit-text";
    const NAME = document.createElement("label");
    NAME.className = "habit-name";
    NAME.htmlFor = BOX.id;
    NAME.textContent = habit.name;
    const RECIPE = document.createElement("p");
    RECIPE.className = "habit-recipe";
    RECIPE.id = `recipe-${habit.id}`;
    RECIPE.textContent = recipe(habit);
    TEXT.append(NAME, RECIPE);
    ROW.append(BOX, TEXT);
    return ROW;
}

function render(setup: TodaySetup, state: Backup): void {
    const { root, today } = setup;
    const DUE = state.habits.filter(
        (h) => !h.archived && isDue(h, today, state.log[h.id] ?? {}),
    );
    element(root, "#habitList").replaceChildren(
        ...DUE.map((h) =>
            habitRow(h, doneOn(h, state.log[h.id] ?? {}, today), root),
        ),
    );
    element(root, "#emptyToday").toggleAttribute("hidden", DUE.length > 0);
}

/** The data on screen, saved and redrawn on every change. */
interface TodayStore {
    current(): Backup;
    commit(next: Backup): void;
}

function textField(data: FormData, name: string): string {
    const VALUE = data.get(name);
    return typeof VALUE === "string" ? VALUE : "";
}

function listenForTicks(setup: TodaySetup, store: TodayStore): void {
    element(setup.root, "#habitList").addEventListener("change", (event) => {
        const BOX = event.target;
        if (!(BOX instanceof HTMLInputElement) || !BOX.dataset.habitId) {
            return;
        }
        const AT = { habitId: BOX.dataset.habitId, day: setup.today };
        const STATE = store.current();
        const LEVEL = BOX.checked ? 0 : null;
        store.commit({ ...STATE, log: setCheck(STATE.log, AT, LEVEL) });
    });
}

function listenForNewHabits(setup: TodaySetup, store: TodayStore): void {
    const FORM = element<HTMLFormElement>(setup.root, "#addHabit");
    FORM.addEventListener("submit", (event) => {
        event.preventDefault();
        const DATA = new FormData(FORM);
        const HABIT = newHabit({
            id: setup.newId(),
            name: textField(DATA, "name"),
            tinyVersion: textField(DATA, "tinyVersion"),
            anchor: textField(DATA, "anchor"),
            startDate: setup.today,
        });
        const STATE = store.current();
        store.commit({ ...STATE, habits: [...STATE.habits, HABIT] });
        FORM.reset();
    });
}

/** Shows Today and keeps it and the saved data in step as habits are added and ticked. */
export function mountToday(setup: TodaySetup): void {
    let state = loadState(setup.storage);
    const STORE: TodayStore = {
        current: () => state,
        commit(next) {
            state = next;
            saveState(setup.storage, state);
            render(setup, state);
        },
    };
    listenForTicks(setup, STORE);
    listenForNewHabits(setup, STORE);
    render(setup, state);
}

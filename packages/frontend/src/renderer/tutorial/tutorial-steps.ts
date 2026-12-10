/** What the first-run tour says, and which screen and control each step points at. */

/** Settings sections the tour opens. */
export type TutorialSettingsSection = "days-off" | "experience" | "plan-budget";

/** The screen a step opens before it is shown. */
export type TutorialPlace =
    | { screen: "books" | "schedule" | "stats" | "today" }
    | { screen: "settings"; section: TutorialSettingsSection };

/** One step of the tour. */
export interface TutorialStep {
    paragraphs: readonly string[];
    place: TutorialPlace;
    /** Element id to highlight, or null for a step about the whole screen. */
    targetId: string | null;
    title: string;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
    {
        paragraphs: [
            "Bartleby turns your reading list into a daily plan. You add books and say how much time you have. Bartleby plans what to read each day and estimates when you will finish each book.",
            "This tour takes about two minutes. Press Next to go on, or Skip tour to close it. You can replay it later from Help.",
        ],
        place: { screen: "today" },
        targetId: null,
        title: "Welcome to Bartleby",
    },
    {
        paragraphs: [
            "Press Add book, the outlined button. Search by title or author to fill in the details from Open Library, or type them in yourself.",
            "Check Total pages, and enter how many pages you have already read in Page reached. Bartleby uses the pages left to estimate how long the book will take.",
        ],
        place: { screen: "books" },
        targetId: "addBookBtn",
        title: "Add a book",
    },
    {
        paragraphs: [
            "These settings are in the Scheduling section of adding or editing a book.",
            "Priority runs from 1 to 5. Books at 1 are read first.",
            "Difficulty runs from 1 to 10. A harder book is planned at a slower reading speed, so each page gets more time.",
        ],
        place: { screen: "books" },
        targetId: "addBookBtn",
        title: "Set priority and difficulty",
    },
    {
        paragraphs: [
            "Deadline is the date you need to finish by. Books with a deadline come first, and Bartleby warns you if one will be late.",
            "Max minutes / day limits how long you read the book in one session.",
            "After Book, under Additional options, keeps a book off the plan until another book is finished. Use it to read a series in order.",
        ],
        place: { screen: "books" },
        targetId: "addBookBtn",
        title: "Set deadlines and order",
    },
    {
        paragraphs: [
            "Minutes per day is how long you plan to read each day.",
            "Open Custom weekday minutes to give some days more or less time, such as longer sessions on weekends.",
        ],
        place: { screen: "settings", section: "plan-budget" },
        targetId: "minutesGrid",
        title: "Set your reading time",
    },
    {
        paragraphs: [
            'Base reading speed is how many words you read per minute. The default is 250. You can follow the link, "Test reading speed" for a more accurate estimate.',
            "Minimum and maximum books per day set how many books share a day.",
        ],
        place: { screen: "settings", section: "plan-budget" },
        targetId: "planGrid",
        title: "Set your pace",
    },
    {
        paragraphs: [
            "Add days off to pick dates you will not read, such as a vacation. Bartleby won't plan reading on those days.",
        ],
        place: { screen: "settings", section: "days-off" },
        targetId: "addDayOffBtn",
        title: "Plan around days off",
    },
    {
        paragraphs: [
            "Daily goal minutes sets the target for the goal meter on Today. Reduce motion turns off animation.",
        ],
        place: { screen: "settings", section: "experience" },
        targetId: "dailyGoalInput",
        title: "Set a daily goal",
    },
    {
        paragraphs: [
            "Today shows what to read now: the book, the page to reach, and how long it should take. You can change the time if you'd like to.",
            "When you stop, type the page you reached into Page reached and press Complete session. Bartleby plans the rest of the book from there.",
        ],
        place: { screen: "today" },
        targetId: "todayLogSessionBtn",
        title: "Read and log a session",
    },
    {
        paragraphs: [
            "Today's reading lists every session for the day. Pick one to read it next.",
            "Today's sessions stay the same when you add or edit books. To bring in a new high priority book today, press Replan today. It rebuilds the sessions you haven't finished.",
        ],
        place: { screen: "today" },
        targetId: "todayReplanBtn",
        title: "Change today's plan",
    },
    {
        paragraphs: [
            "Schedule shows your plan one day at a time. Use the arrows to move between days, or press the date to pick one from the calendar.",
            "Each day lists the books to read and for how long. A cover with a checkmark marks the day you should finish that book.",
        ],
        place: { screen: "schedule" },
        targetId: "calendarDayBtn",
        title: "Look ahead",
    },
    {
        paragraphs: [
            "Stats shows your reading minutes for the year, the books you have finished, and when the rest should be done.",
        ],
        place: { screen: "stats" },
        targetId: null,
        title: "Track your reading",
    },
    {
        paragraphs: [
            "Press Help to replay this tour, back up or restore your library, or read the logs if something goes wrong.",
        ],
        place: { screen: "today" },
        targetId: "helpBtn",
        title: "Find help later",
    },
];

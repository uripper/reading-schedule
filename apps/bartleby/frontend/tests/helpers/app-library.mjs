/** A small, realistic library and schedule for running the whole app. */
const DAY_COUNT = 5;
const RECENT_DAYS = 2;

function dayKey(offset) {
    const DATE = new Date();
    DATE.setDate(DATE.getDate() + offset);
    const MONTH = String(DATE.getMonth() + 1).padStart(2, "0");
    return `${DATE.getFullYear()}-${MONTH}-${String(DATE.getDate()).padStart(2, "0")}`;
}

function book(id, [title, author], fields = {}) {
    return {
        author,
        blocked_by: null,
        book_id: id,
        collections: [],
        cover_local_path: "",
        cover_url: "",
        deadline: null,
        difficulty: 3,
        finished_at: null,
        lookup_note: "",
        max_minutes_per_day: null,
        min_blocks_per_session: 1,
        pages_read: 120,
        pages_total: 400,
        priority: 3,
        progress_percent: 30,
        scheduled_days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        shelf: "Novels",
        status: "in_progress",
        title,
        words_total: 100_000,
        ...fields,
    };
}

function session(id, title, date) {
    return {
        book_id: id,
        date,
        finish: false,
        minutes: 30,
        session_index: 1,
        title,
        words_planned: 6000,
    };
}

/** Saved state with books in every status and sessions either side of today. */
export function appLibrary() {
    const DAYS = Array.from({ length: DAY_COUNT }, (_, index) =>
        dayKey(index - RECENT_DAYS),
    );
    return {
        blocked_day_books: {},
        books: [
            book("joyce", ["Ulysses", "James Joyce"], {
                collections: ["Classics"],
                deadline: dayKey(60),
            }),
            book("austen", ["Emma", "Jane Austen"]),
            book("eliot", ["Middlemarch", "George Eliot"], {
                pages_read: 0,
                progress_percent: 0,
                status: "to_read",
            }),
            book("woolf", ["Orlando", "Virginia Woolf"], {
                finished_at: dayKey(-1),
                pages_read: 400,
                progress_percent: 100,
                status: "read",
            }),
            book("melville", ["Moby-Dick", "Herman Melville"], {
                status: "dropped",
            }),
        ],
        feature_flags: { gamificationEnabled: true, socialEnabled: false },
        last_result: {
            created_at: new Date().toISOString(),
            schedule: DAYS.flatMap((day) => [
                session("joyce", "Ulysses", day),
                session("austen", "Emma", day),
            ]),
            summary: { status: "optimal" },
        },
        preferences: {
            dailyGoalMinutes: 30,
            reduceMotion: false,
            reminderEnabled: false,
            reminderTime: "20:00",
            timezone: "UTC",
        },
        schedule_completions: {},
        sessions: [],
        settings: {
            days_off: [dayKey(14)],
            end_date: dayKey(365),
            minutes_per_day: 60,
            plan_mode: "finish_soon",
            start_date: dayKey(-RECENT_DAYS),
            wpm_base: 250,
        },
        state_version: 1,
    };
}

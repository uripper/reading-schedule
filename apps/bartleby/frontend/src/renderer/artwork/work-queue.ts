/** Runs long work in short slices, urgent work first, so a thread stays responsive. */

/** Work that pauses at each `yield`. */
export type Work<Result = void> = Generator<undefined, Result>;

/** "idle" work waits for everything else, and for any animation to end. */
export type Urgency = "urgent" | "idle";

export interface WorkClock {
    /** How long a slice may keep the thread. */
    readonly sliceMs: number;
    readonly now: () => number;
    /** Calls back once the thread has had a chance to do something else. */
    readonly defer: (callback: () => void) => void;
}

interface Job {
    readonly urgency: Urgency;
    readonly work: Work;
}

/** Runs work to its end at once. */
export function finishWork<Result>(work: Work<Result>): Result {
    for (;;) {
        const step = work.next();
        if (step.done === true) {
            return step.value;
        }
    }
}

export class WorkQueue {
    readonly #clock: WorkClock;
    readonly #jobs = new Map<string, Job>();
    readonly #holds = new Set<string>();
    #isScheduled = false;

    public constructor(clock: WorkClock) {
        this.#clock = clock;
    }

    /** Adds work, dropping any unfinished work under the same key. */
    public add(key: string, urgency: Urgency, work: Work): void {
        this.#jobs.delete(key);
        this.#jobs.set(key, { urgency, work });
        this.#schedule();
    }

    public drop(key: string): void {
        this.#jobs.delete(key);
    }

    /** Drops all idle work. */
    public dropIdle(): void {
        for (const [key, job] of this.#jobs) {
            if (job.urgency === "idle") {
                this.#jobs.delete(key);
            }
        }
    }

    /** Keeps idle work waiting until every hold is released. */
    public hold(key: string): void {
        this.#holds.add(key);
    }

    public release(key: string): void {
        this.#holds.delete(key);
        this.#schedule();
    }

    #schedule(): void {
        if (!this.#isScheduled && this.#next() !== null) {
            this.#isScheduled = true;
            this.#clock.defer(() => {
                this.#isScheduled = false;
                try {
                    this.#runSlice();
                } finally {
                    this.#schedule();
                }
            });
        }
    }

    #next(): string | null {
        let idle: string | null = null;
        for (const [key, job] of this.#jobs) {
            if (job.urgency === "urgent") {
                return key;
            }
            idle ??= key;
        }
        return this.#holds.size === 0 ? idle : null;
    }

    #runSlice(): void {
        const endMs = this.#clock.now() + this.#clock.sliceMs;
        for (
            let key = this.#next();
            key !== null;
            key = this.#clock.now() < endMs ? this.#next() : null
        ) {
            this.#runStep(key);
        }
    }

    #runStep(key: string): void {
        const job = this.#jobs.get(key);
        if (job === undefined) {
            return;
        }
        let isDone = true;
        try {
            isDone = job.work.next().done === true;
        } finally {
            // Work that fails is dropped too, or it would block the rest.
            if (isDone && this.#jobs.get(key) === job) {
                this.#jobs.delete(key);
            }
        }
    }
}

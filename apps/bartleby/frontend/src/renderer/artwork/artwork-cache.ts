/** Keeps the most recently used artworks within a size limit. */

export class RecentCache<Value> {
    readonly #capacity: number;
    readonly #sizeOf: (value: Value) => number;
    readonly #entries = new Map<string, Value>();
    #size = 0;

    /** Counts entries unless `sizeOf` measures them in the capacity's unit. */
    public constructor(
        capacity: number,
        sizeOf: (value: Value) => number = () => 1,
    ) {
        this.#capacity = capacity;
        this.#sizeOf = sizeOf;
    }

    public get(key: string): Value | undefined {
        const value = this.#entries.get(key);
        if (value !== undefined) {
            this.#entries.delete(key);
            this.#entries.set(key, value);
        }
        return value;
    }

    public put(key: string, value: Value): void {
        this.#remove(key);
        this.#entries.set(key, value);
        this.#size += this.#sizeOf(value);
        this.#trim();
    }

    #remove(key: string): void {
        const value = this.#entries.get(key);
        if (value !== undefined) {
            this.#entries.delete(key);
            this.#size -= this.#sizeOf(value);
        }
    }

    /** Drops the oldest entries, but never the one just added. */
    #trim(): void {
        for (const key of this.#entries.keys()) {
            if (this.#size <= this.#capacity || this.#entries.size <= 1) {
                return;
            }
            this.#remove(key);
        }
    }
}

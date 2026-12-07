/**
 * Linear-time questions about the After Book graph.
 *
 * Each book comes after at most one other book, so the links form chains
 * that can only loop back on themselves. Following every book's chain
 * separately costs time proportional to the books times the chain length,
 * which grows with the square of a long series. These helpers answer the
 * same questions in one pass over the links.
 *
 * Graphs are given as `blocked_by` by book id, with empty text for no link.
 */

/**
 * Lists, for each book, the books that come directly after it.
 * @param blockerById - Each book's `blocked_by`, keyed by book id.
 * @returns Ids of the books that come directly after each id.
 */
function booksAfterById(
    blockerById: ReadonlyMap<string, string>,
): Map<string, string[]> {
    const AFTER = new Map<string, string[]>();
    for (const [ID, BLOCKER_ID] of blockerById) {
        if (BLOCKER_ID === "") {
            continue;
        }
        const IDS = AFTER.get(BLOCKER_ID);
        if (IDS === undefined) {
            AFTER.set(BLOCKER_ID, [ID]);
            continue;
        }
        IDS.push(ID);
    }
    return AFTER;
}

/**
 * Queues the ids not reached yet and marks them reached.
 * @param ids - Candidate ids.
 * @param reached - Ids already reached; updated.
 * @param pending - Ids still to expand; updated.
 */
function reachNew(
    ids: readonly string[],
    reached: Set<string>,
    pending: string[],
): void {
    for (const ID of ids) {
        if (!reached.has(ID)) {
            reached.add(ID);
            pending.push(ID);
        }
    }
}

/**
 * Finds the books whose chain leads to a target, directly or through others.
 * @param blockerById - Each book's `blocked_by`, keyed by book id.
 * @param targetId - Book being looked for.
 * @returns Ids that reach the target in one or more links, in no set order;
 *   the target itself is included only when it sits on a loop.
 */
export function idsReaching(
    blockerById: ReadonlyMap<string, string>,
    targetId: string,
): Set<string> {
    const AFTER = booksAfterById(blockerById);
    const REACHED = new Set<string>();
    const PENDING = [targetId];
    let current = PENDING.pop();
    while (current !== undefined) {
        reachNew(AFTER.get(current) ?? [], REACHED, PENDING);
        current = PENDING.pop();
    }
    return REACHED;
}

/**
 * Finds every book linked to a book, before or after it, directly or through
 * others.
 * @param blockerById - Each book's `blocked_by`, keyed by book id.
 * @param startId - Book whose links are followed.
 * @returns Linked ids, including the start.
 */
export function linkedIds(
    blockerById: ReadonlyMap<string, string>,
    startId: string,
): Set<string> {
    const AFTER = booksAfterById(blockerById);
    const REACHED = new Set([startId]);
    const PENDING = [startId];
    let current = PENDING.pop();
    while (current !== undefined) {
        const BEFORE = blockerById.get(current) ?? "";
        reachNew(AFTER.get(current) ?? [], REACHED, PENDING);
        reachNew(BEFORE === "" ? [] : [BEFORE], REACHED, PENDING);
        current = PENDING.pop();
    }
    return REACHED;
}

interface LoopSearch {
    blockerById: ReadonlyMap<string, string>;
    done: Set<string>;
    onLoop: Set<string>;
}

/**
 * Whether a chain walk stops at an id: the chain ended, the book was settled
 * by an earlier walk, or this walk already passed it.
 * @param search - Graph and the books already settled.
 * @param pathIndex - Position of each id in the current walk.
 * @param id - Next id in the chain.
 * @returns `true` when the walk stops here.
 */
function chainStops(
    search: LoopSearch,
    pathIndex: ReadonlyMap<string, number>,
    id: string,
): boolean {
    return id === "" || search.done.has(id) || pathIndex.has(id);
}

/**
 * Follows one chain until it ends, reaches a settled book, or repeats.
 * A repeat within this walk closes a loop; its books are recorded.
 * @param search - Graph and the books already settled.
 * @param startId - Book whose chain is followed.
 */
function settleChain(search: LoopSearch, startId: string): void {
    const PATH: string[] = [];
    const PATH_INDEX = new Map<string, number>();
    let current = startId;
    while (!chainStops(search, PATH_INDEX, current)) {
        PATH_INDEX.set(current, PATH.length);
        PATH.push(current);
        current = search.blockerById.get(current) ?? "";
    }
    const LOOP = PATH.slice(PATH_INDEX.get(current) ?? PATH.length);
    for (const ID of LOOP) {
        search.onLoop.add(ID);
    }
    for (const ID of PATH) {
        search.done.add(ID);
    }
}

/**
 * Finds every book whose chain leads back to itself.
 * Each book is walked once in total, so this is linear in the library size.
 * @param blockerById - Each book's `blocked_by`, keyed by book id.
 * @returns Ids of books on a loop.
 */
export function idsOnLoops(
    blockerById: ReadonlyMap<string, string>,
): Set<string> {
    const SEARCH: LoopSearch = {
        blockerById,
        done: new Set<string>(),
        onLoop: new Set<string>(),
    };
    for (const ID of blockerById.keys()) {
        settleChain(SEARCH, ID);
    }
    return SEARCH.onLoop;
}

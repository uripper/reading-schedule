/** Identifies a book's landscape, so it is the same on every screen. */
import type { Book } from "../../types/types.ts";
import type { ArtworkIdentity } from "../artwork/artwork-seed.ts";

type DescribedBook = Pick<Book, "author" | "pages_total" | "title">;

/** A book no longer in the library is known only by its title. */
export function bookArtworkIdentity(
    book: DescribedBook | null | undefined,
    title = "",
): ArtworkIdentity {
    return {
        author: book?.author ?? "",
        pagesTotal: book?.pages_total ?? null,
        title: book?.title ?? title,
    };
}

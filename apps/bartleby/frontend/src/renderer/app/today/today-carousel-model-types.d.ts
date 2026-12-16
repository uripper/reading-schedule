import type { CalendarRowWithFinish } from "../../../types/types.ts";
import type { ArtworkIdentity } from "../../artwork/artwork-seed.ts";

export interface TodayCarouselSessionItem {
    completed: boolean;
    minutes: number;
    row: CalendarRowWithFinish;
    rowKey: string;
}

export interface TodayCarouselBookItem {
    artwork: ArtworkIdentity;
    author: string;
    bookId: string;
    coverSrc: string;
    sessions: TodayCarouselSessionItem[];
    targetRow: TodayCarouselSessionItem;
    title: string;
}

export interface TodayCarouselActiveItem {
    afterPagesRead: number | null;
    afterPercent: number;
    book: TodayCarouselBookItem;
    pagesRead: number | null;
    pagesTotal: number | null;
    progressPercent: number;
    row: TodayCarouselSessionItem;
}

export interface TodayCarouselModel {
    active: TodayCarouselActiveItem | null;
    books: TodayCarouselBookItem[];
    selectedBookId: string;
}

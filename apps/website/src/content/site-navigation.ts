/**
 * Shared primary navigation content for the public site.
 */

import type { NavItem } from "../types/site-content.ts";
import {
    FEATURES_SECTION_URL,
    PERFORMANCE_PAGE_URL,
    WORKFLOW_SECTION_URL,
    WEB_APP_URL,
} from "./site-urls.ts";

export const NAV_ITEMS: readonly NavItem[] = [
    { href: FEATURES_SECTION_URL, label: "Why Bartleby" },
    { href: WORKFLOW_SECTION_URL, label: "How it works" },
    { href: PERFORMANCE_PAGE_URL, label: "Bartleby is Fast" },
    { href: WEB_APP_URL, label: "Open in your browser" },
];

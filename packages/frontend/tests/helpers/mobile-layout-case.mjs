import { env } from "node:process";
import { after, before, test } from "node:test";

import { openMobileBrowser } from "./mobile-browser.mjs";

const ENABLED = Boolean(env.BARTLEBY_CHROME);
export let browser;

const LAYOUT_FIXTURE = `(() => {
        const track = document.querySelector('#todayCarouselTrack');
        track.innerHTML = ['Le Comte de Monte-Cristo', 'Literary Theory', 'Ulysses']
            .map((title, index) => '<button class="today-carousel-item ' +
                (index === 0 ? 'is-selected' : '') + '" type="button">' +
                '<span class="today-carousel-fallback">' + title + '</span></button>').join('');
        document.querySelector('#todayActiveBookBar').textContent =
            'Le Comte de Monte-Cristo | Alexandre Dumas';
        const toolbar = document.querySelector('.books-toolbar');
        toolbar.insertAdjacentHTML('beforeend', '<div class="books-controls">' +
            '<label class="books-control books-control-search">Search' +
            '<input class="books-control-input" placeholder="Search books"></label>' +
            '<div class="books-secondary-controls">' +
            ['Shelf','Collection','Status','Sort','Group by'].map(label =>
                '<label class="books-control">' + label +
                '<select class="books-control-select"><option>All</option></select></label>'
            ).join('') + '</div></div>');
        document.querySelector('#booksGrid').innerHTML =
            '<article class="book-card"><button class="book-cover-btn">' +
            '<span class="cover-fallback">Book cover</span></button><div class="book-meta">' +
            '<h2 class="book-title">Le Comte de Monte-Cristo</h2>' +
            '<p class="book-subtitle">Alexandre Dumas</p>' +
            '<p class="book-stats">97 of 928 pages</p>' +
            '<span class="book-status-pill">In progress</span></div></article>';
        document.querySelector('#booksEmpty').hidden = true;
        document.querySelector('#calendarControls').innerHTML =
            '<button class="btn">Previous</button><h2>December 2026</h2>' +
            '<button class="btn">Next</button>';
        document.querySelector('#calendar').innerHTML =
            ['M','T','W','T','F','S','S'].map(day =>
                '<span class="calendar-weekday">' + day + '</span>').join('') +
            '<div class="calendar-grid">' + Array.from({length: 35}, (_, i) =>
                '<button class="day"><span class="day-date">' + (i + 1) +
                '</span><span class="day-event-count">2 sessions</span></button>').join('') +
            '</div>';
        document.querySelector('#statsDashboard').innerHTML =
            '<div class="stats-kpi-grid">' +
            ['Reading time','Pages','Books','Sessions'].map((label, i) =>
                '<article class="stats-card"><h2>' + label + '</h2>' +
                '<p class="stats-value">' + [45,97,4,2][i] + '</p>' +
                '<p class="stats-note">This month</p></article>').join('') +
            '</div><div class="stats-secondary-grid"><section class="stats-panel">' +
            '<h2 class="stats-section-heading">By status</h2></section>' +
            '<section class="stats-panel"><h2 class="stats-section-heading">' +
            'Monthly activity</h2><div class="month-bars">' +
            Array.from({length:12}, (_, i) => '<div class="month-bar-item">' +
                '<div class="month-bar-track"></div><span class="month-bar-label">' +
                (i + 1) + '</span></div>').join('') + '</div></section></div>';
    })()`;

export function startMobileLayout() {
    before(async () => {
        if (!ENABLED) {
            return;
        }
        browser = await openMobileBrowser();
        await browser.evaluate(LAYOUT_FIXTURE);
    });
    after(async () => {
        await browser?.close();
    });
}

export async function measure(screen, size, expression) {
    const VIEWPORT =
        typeof size === "number" ? { width: size, height: 800 } : size;
    await browser.viewport(VIEWPORT.width, VIEWPORT.height);
    return browser.evaluate(`(() => {
        document.querySelectorAll('main > .panel').forEach(panel => {
            const active = panel.id === 'tab-${screen}';
            panel.hidden = !active;
            panel.classList.toggle('is-active', active);
        });
        return ${expression};
    })()`);
}

export function box(selector) {
    return `(() => {const r = document.querySelector('${selector}').getBoundingClientRect();
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}})()`;
}

export function layoutTest(name, run) {
    test(name, { skip: !ENABLED }, run);
}

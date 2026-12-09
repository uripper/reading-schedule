import { env } from "node:process";
import { after, before, test } from "node:test";

import { openMobileBrowser } from "./mobile-browser.mjs";

const ENABLED = Boolean(env.BARTLEBY_CHROME);
export let browser;

const LAYOUT_FIXTURE = `(() => {
        const track = document.querySelector('#todayCarouselTrack');
        track.innerHTML = ['Le Comte de Monte-Cristo', 'Literary Theory', 'Ulysses']
            .map((title, index) => '<button class="item itinerary-item ' +
                (index === 0 ? 'is-selected' : '') + '" type="button">' +
                '<span class="cover"><span class="cover-title">' + title + '</span></span>' +
                '<span class="itinerary-text"><span class="book-name itinerary-title">' + title +
                '</span></span></button>').join('');
        document.querySelector('#todayStageCover').innerHTML =
            '<span class="cover cover-hero cover-tilt"><span class="cover-title">Cover</span></span>';
        document.querySelector('#todayBookTitle').textContent =
            'Le Comte de Monte-Cristo';
        const toolbar = document.querySelector('.books-toolbar');
        toolbar.insertAdjacentHTML('beforeend', '<div class="books-controls">' +
            '<div class="field-search books-control-search">' +
            '<input type="search" placeholder="Search books"></div>' +
            '<div class="books-secondary-controls">' +
            ['Shelf','Collection','Status','Sort','Group by'].map(label =>
                '<label class="books-control">' + label +
                '<select class="books-control-select"><option>All</option></select></label>'
            ).join('') + '</div></div>');
        document.querySelector('#booksGrid').classList.add('item-grid');
        document.querySelector('#booksGrid').innerHTML =
            '<article class="book-card item"><button class="book-cover-btn">' +
            '<span class="cover cover-standing"><span class="cover-title">Book cover</span></span>' +
            '</button><div class="book-meta"><div>' +
            '<h3 class="book-name book-title">Le Comte de Monte-Cristo</h3>' +
            '<p class="book-subtitle">Alexandre Dumas</p></div>' +
            '<div class="book-stats"><p class="book-status">In progress</p><span class="book-pages">97 of 928 pages</span></div>' +
            '<div class="book-actions"><button class="btn btn-icon" aria-label="Edit"></button></div>' +
            '</div></article>';
        document.querySelector('#booksEmpty').hidden = true;
        document.querySelector('#calendarControls').hidden = false;
        document.querySelector('#calendarDayLabel').textContent =
            'Wednesday, September 30, 2026';
        document.querySelector('#calendarDayShortLabel').textContent =
            'Wed, Sep 30, 2026';
        const CALENDAR = document.querySelector('#calendar');
        CALENDAR.innerHTML =
            '<div class="calendar-weekdays">' +
            ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day =>
                '<span class="calendar-weekday">' + day + '</span>').join('') +
            '</div><div class="calendar-grid">' + Array.from({length: 35}, (_, i) =>
                '<button class="day"><span class="day-date">' + (i + 1) +
                '</span><span class="day-marks"><span class="day-planned"></span></span></button>').join('') +
            '</div>';
        CALENDAR.classList.add('has-items');
        document.querySelector('#statsDashboard').innerHTML =
            '<div class="stats-figures">' +
            ['Reading time','Pages','Books','Sessions'].map((label, i) =>
                '<article class="stats-figure"><h2 class="stats-label">' + label +
                '</h2><p class="stats-value">' + [45,97,4,2][i] + '</p>' +
                '<p class="stats-note">This month</p></article>').join('') +
            '</div><div class="stats-stage"><article class="stats-timeline">' +
            '<h2 class="section-title">Monthly activity</h2>' +
            '<div class="timeline-chart">' +
            Array.from({length:12}, () =>
                '<div class="timeline-month"><span class="timeline-track">' +
                '<span class="timeline-bar" style="--share:1">' +
                '<span class="timeline-count">12</span>' +
                '<span class="timeline-segment is-finished"></span>' +
                '<span class="timeline-tip">12 finishes</span></span></span>' +
                '<span class="timeline-name">May</span>' +
                '<span class="timeline-initial">M</span></div>').join('') +
            '</div></article></div>';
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

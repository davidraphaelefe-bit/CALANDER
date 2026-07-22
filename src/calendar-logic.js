/*
 * Pure calendar logic, free of any DOM dependencies.
 *
 * This module is consumed both by the browser (via a <script> tag that
 * exposes the functions on `window.CalendarLogic`) and by the Node.js test
 * suite (via `require`). Keeping the logic here makes it unit-testable.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.CalendarLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const COLORS = {
    birthday: "#e74c3c",
    meeting: "#3498db",
    reminder: "#f39c12",
    other: "#9b59b6"
  };

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const CELLS_PER_GRID = 42;

  // Resolve the display color for an event type, falling back to "other".
  function colorForType(type) {
    return COLORS[type] || COLORS.other;
  }

  // "January 5, 2026" style label for a given date.
  function formatDate(year, month, day) {
    return `${MONTH_NAMES[month]} ${day}, ${year}`;
  }

  // Events occurring on a specific day. Yearly events ignore the year.
  function getEventsForDay(events, year, month, day) {
    return events.filter(ev => {
      if (ev.yearly) return ev.month === month && ev.day === day;
      return ev.year === year && ev.month === month && ev.day === day;
    });
  }

  // Month/year one step earlier, wrapping December -> January.
  function getPrevMonth(year, month) {
    let m = month - 1;
    let y = year;
    if (m < 0) { m = 11; y -= 1; }
    return { year: y, month: m };
  }

  // Month/year one step later, wrapping December -> January.
  function getNextMonth(year, month) {
    let m = month + 1;
    let y = year;
    if (m > 11) { m = 0; y += 1; }
    return { year: y, month: m };
  }

  // Parse a native date-input value ("2026-09-13") into calendar parts.
  // Month is zero-based to match JS Date semantics. Returns null when invalid.
  function parseDateInput(value) {
    if (typeof value !== "string" || !value) return null;
    const parts = value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return null;
    const [year, month, day] = parts;
    return { year, month: month - 1, day };
  }

  // Is the given year within the input's supported [1900, 2100] range?
  function isValidYear(year) {
    return Number.isInteger(year) && year >= 1900 && year <= 2100;
  }

  // Build the 42-cell month grid (6 weeks). Each cell is
  // { day, inMonth, type: "prev" | "current" | "next" }.
  function getCalendarGrid(year, month) {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push({ day: daysInPrevMonth - i, inMonth: false, type: "prev" });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, inMonth: true, type: "current" });
    }

    const remaining = CELLS_PER_GRID - cells.length;
    for (let day = 1; day <= remaining; day++) {
      cells.push({ day, inMonth: false, type: "next" });
    }

    return cells;
  }

  // Create a new event record. Uses idFactory (default Date.now) for the id
  // so tests can supply a deterministic value. Returns a new object; does not
  // mutate anything.
  function createEvent({ title, type, year, month, day, yearly }, idFactory) {
    const makeId = typeof idFactory === "function" ? idFactory : Date.now;
    return {
      id: makeId(),
      title: String(title).trim(),
      type,
      year,
      month,
      day,
      yearly: Boolean(yearly)
    };
  }

  // Return a new array with the event appended.
  function addEvent(events, event) {
    return events.concat([event]);
  }

  // Return a new array with the event of the given id removed.
  function deleteEvent(events, id) {
    return events.filter(e => e.id !== id);
  }

  // Whether the given day is "today" relative to a reference date.
  function isToday(year, month, day, reference) {
    const ref = reference || new Date();
    return (
      day === ref.getDate() &&
      month === ref.getMonth() &&
      year === ref.getFullYear()
    );
  }

  // Safely parse events persisted as JSON. Returns [] for null/invalid input.
  function parseStoredEvents(raw) {
    if (raw === null || raw === undefined) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return {
    COLORS,
    MONTH_NAMES,
    CELLS_PER_GRID,
    colorForType,
    formatDate,
    getEventsForDay,
    getPrevMonth,
    getNextMonth,
    parseDateInput,
    isValidYear,
    getCalendarGrid,
    createEvent,
    addEvent,
    deleteEvent,
    isToday,
    parseStoredEvents
  };
});

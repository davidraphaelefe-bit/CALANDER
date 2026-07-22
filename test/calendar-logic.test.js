"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const logic = require("../src/calendar-logic.js");

test("exports the expected public API", () => {
  const expected = [
    "COLORS", "MONTH_NAMES", "CELLS_PER_GRID", "colorForType", "formatDate",
    "getEventsForDay", "getPrevMonth", "getNextMonth", "parseDateInput",
    "isValidYear", "getCalendarGrid", "createEvent", "addEvent", "deleteEvent",
    "isToday", "parseStoredEvents"
  ];
  for (const key of expected) {
    assert.ok(key in logic, `missing export: ${key}`);
  }
});

test("colorForType", async (t) => {
  await t.test("returns the mapped color for a known type", () => {
    assert.equal(logic.colorForType("birthday"), "#e74c3c");
    assert.equal(logic.colorForType("meeting"), "#3498db");
    assert.equal(logic.colorForType("reminder"), "#f39c12");
    assert.equal(logic.colorForType("other"), "#9b59b6");
  });

  await t.test("falls back to the 'other' color for unknown types", () => {
    assert.equal(logic.colorForType("unknown"), logic.COLORS.other);
    assert.equal(logic.colorForType(undefined), logic.COLORS.other);
    assert.equal(logic.colorForType(""), logic.COLORS.other);
  });
});

test("formatDate", async (t) => {
  await t.test("formats a date as 'Month D, YYYY'", () => {
    assert.equal(logic.formatDate(2026, 0, 5), "January 5, 2026");
    assert.equal(logic.formatDate(1999, 11, 31), "December 31, 1999");
  });
});

test("getEventsForDay", async (t) => {
  const events = [
    { id: 1, title: "One-time", year: 2026, month: 5, day: 10, yearly: false },
    { id: 2, title: "Birthday", year: 1990, month: 5, day: 10, yearly: true },
    { id: 3, title: "Other day", year: 2026, month: 5, day: 11, yearly: false }
  ];

  await t.test("returns non-yearly events matching year, month and day", () => {
    const result = logic.getEventsForDay(events, 2026, 5, 10);
    assert.deepEqual(result.map(e => e.id), [1, 2]);
  });

  await t.test("matches yearly events regardless of year", () => {
    const result = logic.getEventsForDay(events, 2050, 5, 10);
    assert.deepEqual(result.map(e => e.id), [2]);
  });

  await t.test("excludes non-yearly events from a different year", () => {
    const result = logic.getEventsForDay(events, 2025, 5, 10);
    assert.deepEqual(result.map(e => e.id), [2]);
  });

  await t.test("returns an empty array when nothing matches", () => {
    assert.deepEqual(logic.getEventsForDay(events, 2026, 0, 1), []);
    assert.deepEqual(logic.getEventsForDay([], 2026, 5, 10), []);
  });
});

test("getPrevMonth", async (t) => {
  await t.test("steps back within the same year", () => {
    assert.deepEqual(logic.getPrevMonth(2026, 5), { year: 2026, month: 4 });
  });

  await t.test("wraps from January to the previous December", () => {
    assert.deepEqual(logic.getPrevMonth(2026, 0), { year: 2025, month: 11 });
  });
});

test("getNextMonth", async (t) => {
  await t.test("steps forward within the same year", () => {
    assert.deepEqual(logic.getNextMonth(2026, 5), { year: 2026, month: 6 });
  });

  await t.test("wraps from December to the next January", () => {
    assert.deepEqual(logic.getNextMonth(2026, 11), { year: 2027, month: 0 });
  });
});

test("parseDateInput", async (t) => {
  await t.test("parses a valid ISO date into zero-based month parts", () => {
    assert.deepEqual(logic.parseDateInput("2026-09-13"), { year: 2026, month: 8, day: 13 });
  });

  await t.test("returns null for empty or non-string input", () => {
    assert.equal(logic.parseDateInput(""), null);
    assert.equal(logic.parseDateInput(null), null);
    assert.equal(logic.parseDateInput(undefined), null);
    assert.equal(logic.parseDateInput(20260913), null);
  });

  await t.test("returns null for malformed values", () => {
    assert.equal(logic.parseDateInput("2026-09"), null);
    assert.equal(logic.parseDateInput("not-a-date"), null);
    assert.equal(logic.parseDateInput("2026-09-13-01"), null);
  });
});

test("isValidYear", async (t) => {
  await t.test("accepts years within [1900, 2100]", () => {
    assert.equal(logic.isValidYear(1900), true);
    assert.equal(logic.isValidYear(2026), true);
    assert.equal(logic.isValidYear(2100), true);
  });

  await t.test("rejects out-of-range, non-integer and NaN years", () => {
    assert.equal(logic.isValidYear(1899), false);
    assert.equal(logic.isValidYear(2101), false);
    assert.equal(logic.isValidYear(2026.5), false);
    assert.equal(logic.isValidYear(NaN), false);
  });
});

test("getCalendarGrid", async (t) => {
  await t.test("always returns a full 42-cell grid", () => {
    for (let month = 0; month < 12; month++) {
      assert.equal(logic.getCalendarGrid(2026, month).length, 42);
    }
  });

  await t.test("labels leading and trailing days as out of month", () => {
    // June 2026 starts on a Monday (getDay() === 1), so one leading cell.
    const grid = logic.getCalendarGrid(2026, 5);
    assert.equal(grid[0].type, "prev");
    assert.equal(grid[0].inMonth, false);
    assert.equal(grid[0].day, 31); // May 31

    assert.equal(grid[1].type, "current");
    assert.equal(grid[1].inMonth, true);
    assert.equal(grid[1].day, 1);

    const current = grid.filter(c => c.inMonth);
    assert.equal(current.length, 30); // June has 30 days
    assert.equal(current[current.length - 1].day, 30);

    const last = grid[grid.length - 1];
    assert.equal(last.type, "next");
    assert.equal(last.inMonth, false);
  });

  await t.test("has no leading cells when the month starts on Sunday", () => {
    // February 2026 starts on a Sunday (getDay() === 0).
    const grid = logic.getCalendarGrid(2026, 1);
    assert.equal(grid[0].type, "current");
    assert.equal(grid[0].day, 1);
  });

  await t.test("accounts for leap years", () => {
    const leap = logic.getCalendarGrid(2024, 1).filter(c => c.inMonth);
    assert.equal(leap.length, 29);
    const nonLeap = logic.getCalendarGrid(2026, 1).filter(c => c.inMonth);
    assert.equal(nonLeap.length, 28);
  });
});

test("createEvent", async (t) => {
  await t.test("builds a normalized event using a supplied id factory", () => {
    const ev = logic.createEvent(
      { title: "  Party  ", type: "birthday", year: 2026, month: 5, day: 10, yearly: true },
      () => 42
    );
    assert.deepEqual(ev, {
      id: 42, title: "Party", type: "birthday",
      year: 2026, month: 5, day: 10, yearly: true
    });
  });

  await t.test("coerces the yearly flag to a boolean", () => {
    const ev = logic.createEvent(
      { title: "x", type: "other", year: 2026, month: 0, day: 1 },
      () => 1
    );
    assert.equal(ev.yearly, false);
  });

  await t.test("defaults to Date.now for ids when no factory is given", () => {
    const before = Date.now();
    const ev = logic.createEvent({ title: "x", type: "other", year: 2026, month: 0, day: 1 });
    assert.ok(ev.id >= before);
    assert.equal(typeof ev.id, "number");
  });
});

test("addEvent", async (t) => {
  await t.test("appends without mutating the original array", () => {
    const original = [{ id: 1 }];
    const result = logic.addEvent(original, { id: 2 });
    assert.deepEqual(result.map(e => e.id), [1, 2]);
    assert.equal(original.length, 1);
  });
});

test("deleteEvent", async (t) => {
  await t.test("removes the matching id without mutating the original", () => {
    const original = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const result = logic.deleteEvent(original, 2);
    assert.deepEqual(result.map(e => e.id), [1, 3]);
    assert.equal(original.length, 3);
  });

  await t.test("returns an equivalent list when the id is absent", () => {
    const result = logic.deleteEvent([{ id: 1 }], 99);
    assert.deepEqual(result.map(e => e.id), [1]);
  });
});

test("isToday", async (t) => {
  const reference = new Date(2026, 6, 22);

  await t.test("is true for the reference date's parts", () => {
    assert.equal(logic.isToday(2026, 6, 22, reference), true);
  });

  await t.test("is false when any part differs", () => {
    assert.equal(logic.isToday(2026, 6, 23, reference), false);
    assert.equal(logic.isToday(2026, 5, 22, reference), false);
    assert.equal(logic.isToday(2025, 6, 22, reference), false);
  });

  await t.test("defaults the reference to the current date", () => {
    const now = new Date();
    assert.equal(logic.isToday(now.getFullYear(), now.getMonth(), now.getDate()), true);
  });
});

test("parseStoredEvents", async (t) => {
  await t.test("parses a valid JSON array", () => {
    assert.deepEqual(logic.parseStoredEvents('[{"id":1}]'), [{ id: 1 }]);
  });

  await t.test("returns an empty array for null/undefined", () => {
    assert.deepEqual(logic.parseStoredEvents(null), []);
    assert.deepEqual(logic.parseStoredEvents(undefined), []);
  });

  await t.test("returns an empty array for invalid JSON", () => {
    assert.deepEqual(logic.parseStoredEvents("{not json"), []);
  });

  await t.test("returns an empty array for non-array JSON", () => {
    assert.deepEqual(logic.parseStoredEvents('{"id":1}'), []);
    assert.deepEqual(logic.parseStoredEvents("42"), []);
  });
});

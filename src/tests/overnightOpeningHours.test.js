import { isAfterClosing, isBeforeOpening } from "@/utils/storeTimezone";

const at = (now, open, close) => {
  const minutes = (time) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  return {
    nowMinutes: minutes(now),
    openMinutes: minutes(open),
    closeMinutes: minutes(close)
  };
};

test.each([
  // now, open, close, before opening, after closing
  ["07:00", "08:00", "21:00", true, false],
  ["12:00", "08:00", "21:00", false, false],
  ["21:01", "08:00", "21:00", false, true],
  // Closes at midnight.
  ["22:52", "08:00", "00:00", false, false],
  ["00:30", "08:00", "00:00", true, true],
  // Closes after midnight.
  ["23:00", "18:00", "02:00", false, false],
  ["01:00", "18:00", "02:00", false, false],
  ["02:30", "18:00", "02:00", true, true],
  // Open around the clock.
  ["03:00", "00:00", "00:00", false, false]
])("%s at a store open %s-%s", (now, open, close, before, after) => {
  expect(isBeforeOpening(at(now, open, close))).toBe(before);
  expect(isAfterClosing(at(now, open, close))).toBe(after);
});

test("no schedule or a closed day is neither", () => {
  for (const schedule of [null, { nowMinutes: 600, openMinutes: null, closeMinutes: null }]) {
    expect(isBeforeOpening(schedule)).toBe(false);
    expect(isAfterClosing(schedule)).toBe(false);
  }
});

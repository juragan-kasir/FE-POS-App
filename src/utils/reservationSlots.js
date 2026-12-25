import { parseScheduleTimeToMinutes } from "@/utils/storeTimezone";

export const DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday"
];

const DAY = 24 * 60;
const STEP = 30;

const timeLabel = (minutes) => {
  const m = minutes % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const hoursOn = (openingHours, weekday) => {
  const entry = openingHours.find((hours) => hours.day === DAY_NAMES[weekday]);
  if (!entry) return null;
  if (entry.is24Hours) return { from: 0, to: DAY };
  const from = parseScheduleTimeToMinutes(entry.open);
  const close = parseScheduleTimeToMinutes(entry.close);
  if (from == null || close == null) return null;
  // Closing at or before opening means the next day: 18:00-02:00, 08:00-00:00.
  return { from, to: close <= from ? close + DAY : close };
};

const range = (from, to) => {
  const slots = [];
  for (let m = from; m <= to; m += STEP) slots.push(m);
  return slots;
};

// The times a reservation on `date` can start and end, or null when the day
// has no hours (any time). A date is the calendar date, so its first hours can
// belong to the evening before: 01:00 on Saturday at a store open Friday
// 18:00-02:00. End times follow the chosen start and may pass midnight.
export const reservationSlots = (openingHours, date, startTime) => {
  const today = date && hoursOn(openingHours, date.getDay());
  if (!today) return null;
  const evening = hoursOn(openingHours, (date.getDay() + 6) % 7);
  const windows = [today];
  if (evening?.to > DAY) {
    windows.unshift({ from: 0, to: Math.min(evening.to - DAY, today.from) });
  }

  const start = parseScheduleTimeToMinutes(startTime);
  const endsIn = ({ from, to }) => {
    if (start == null) return range(from + STEP, to);
    return start >= from && start < to ? range(start + STEP, to) : [];
  };
  const labels = (minutes) => [...new Set(minutes.map(timeLabel))];
  return {
    start: labels(
      windows.flatMap(({ from, to }) => range(from, to).filter((m) => m < to && m < DAY))
    ),
    end: labels(windows.flatMap(endsIn))
  };
};

export const endsNextDay = (startTime, endTime) =>
  Boolean(startTime && endTime) && endTime <= startTime;

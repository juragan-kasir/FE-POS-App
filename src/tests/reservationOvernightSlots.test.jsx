import { renderHook, act } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { reservationSlots } from "@/utils/reservationSlots";
import { useReservationTimes } from "@/page/reservation/useReservationTimes";

const week = (open, close) =>
  ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].map((day) => ({
    day,
    open,
    close
  }));
const FRIDAY = new Date(2027, 2, 5);
const SATURDAY = new Date(2027, 2, 6);

test("a store that closes at midnight takes reservations all evening", () => {
  const hours = week("08:00", "00:00");
  const { start, end } = reservationSlots(hours, FRIDAY, "");
  expect(start[0]).toBe("08:00");
  expect(start.at(-1)).toBe("23:30");
  expect(end.at(-1)).toBe("00:00");
  expect(reservationSlots(hours, FRIDAY, "22:30").end).toEqual(["23:00", "23:30", "00:00"]);
});

test("a store open past midnight: late evening and the hours after midnight", () => {
  const hours = week("18:00", "02:00");
  const { start } = reservationSlots(hours, FRIDAY, "");
  expect(start.slice(0, 5)).toEqual(["00:00", "00:30", "01:00", "01:30", "18:00"]);
  expect(start.at(-1)).toBe("23:30");
  expect(reservationSlots(hours, FRIDAY, "23:00").end).toEqual([
    "23:30",
    "00:00",
    "00:30",
    "01:00",
    "01:30",
    "02:00"
  ]);
  expect(reservationSlots(hours, FRIDAY, "01:00").end).toEqual(["01:30", "02:00"]);
});

test("the hours after midnight need the evening before to be open", () => {
  const hours = week("18:00", "02:00").map((entry) =>
    entry.day === "friday" ? { ...entry, open: null, close: null } : entry
  );
  expect(reservationSlots(hours, SATURDAY, "").start[0]).toBe("18:00");
});

test("daytime hours, a 24-hour store, and a day without hours", () => {
  const day = reservationSlots(week("10:00", "12:00"), FRIDAY, "");
  expect(day).toEqual({
    start: ["10:00", "10:30", "11:00", "11:30"],
    end: ["10:30", "11:00", "11:30", "12:00"]
  });
  const always = week("00:00", "23:59").map((entry) => ({ ...entry, is24Hours: true }));
  expect(reservationSlots(always, FRIDAY, "").start).toHaveLength(48);
  expect(reservationSlots([], FRIDAY, "")).toBeNull();
  expect(reservationSlots(week("10:00", "12:00"), undefined, "")).toBeNull();
});

test("the form keeps 23:00-01:00, says it ends the next day, and drops times that no longer fit", () => {
  const { result, rerender } = renderHook(
    ({ hours }) => {
      const form = useForm({
        defaultValues: { reservationDate: FRIDAY, startTime: "23:00", endTime: "01:00" }
      });
      return { form, times: useReservationTimes(form, hours) };
    },
    { initialProps: { hours: week("18:00", "02:00") } }
  );
  expect(result.current.form.getValues(["startTime", "endTime"])).toEqual(["23:00", "01:00"]);
  expect(result.current.times.isNextDay).toBe(true);

  act(() => result.current.form.setValue("startTime", "01:30"));
  expect(result.current.form.getValues("endTime")).toBe("");

  rerender({ hours: week("08:00", "17:00") });
  expect(result.current.form.getValues("startTime")).toBe("");
});

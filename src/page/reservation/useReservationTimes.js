import { useEffect } from "react";
import { DAY_NAMES, endsNextDay, reservationSlots } from "@/utils/reservationSlots";

// The time choices of the reservation form. A picked time that the store's
// hours no longer allow is cleared.
export const useReservationTimes = (form, openingHours) => {
  const date = form.watch("reservationDate");
  const startTime = form.watch("startTime");
  const endTime = form.watch("endTime");

  const offDays = openingHours
    .filter((hours) => !hours.open && !hours.close && !hours.is24Hours)
    .map((hours) => DAY_NAMES.indexOf(hours.day));
  const isOffDay = date ? offDays.includes(date.getDay()) : false;
  const slots = isOffDay ? { start: [], end: [] } : reservationSlots(openingHours, date, startTime);

  const startInvalid = Boolean(slots && startTime) && !slots.start.includes(startTime);
  const endInvalid = Boolean(slots && endTime) && !slots.end.includes(endTime);
  useEffect(() => {
    if (startInvalid) form.setValue("startTime", "");
    if (endInvalid) form.setValue("endTime", "");
  }, [startInvalid, endInvalid]);

  return {
    offDays,
    startSlots: slots?.start ?? null,
    endSlots: slots?.end ?? null,
    isNextDay: endsNextDay(startTime, endTime)
  };
};

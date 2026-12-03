import { BadRequestException } from "@nestjs/common";
export interface BusinessDay {
  open: boolean;
  start: string;
  end: string;
}
export interface BusinessSchedule {
  individual: boolean;
  days: BusinessDay[];
}
export const dayNames = [
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
  "อาทิตย์",
];
export function validateTimeZone(zone: unknown): asserts zone is string {
  if (typeof zone !== "string")
    throw new BadRequestException("Invalid timezone");
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    throw new BadRequestException("Invalid timezone");
  }
}
export function validateSchedule(
  value: unknown,
  zone: unknown,
): BusinessSchedule {
  validateTimeZone(zone);
  const schedule = value as BusinessSchedule;
  if (
    !schedule ||
    typeof schedule.individual !== "boolean" ||
    !Array.isArray(schedule.days) ||
    schedule.days.length !== 7
  )
    throw new BadRequestException("Invalid weekly schedule");
  const days = schedule.days.map((day) => {
    if (
      !day ||
      typeof day.open !== "boolean" ||
      typeof day.start !== "string" ||
      typeof day.end !== "string"
    )
      throw new BadRequestException("Invalid business day");
    if (
      day.open &&
      (!/^([01]\d|2[0-3]):[0-5]\d$/.test(day.start) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.end) ||
        day.start >= day.end)
    )
      throw new BadRequestException(
        "Opening time must precede closing time; overnight hours are unsupported",
      );
    return {
      open: day.open,
      start: day.open ? day.start : "",
      end: day.open ? day.end : "",
    };
  });
  if (
    !schedule.individual &&
    days
      .slice(1, 5)
      .some((day) => JSON.stringify(day) !== JSON.stringify(days[0]))
  )
    throw new BadRequestException("Grouped weekdays must match");
  return { individual: schedule.individual, days };
}
export function scheduleText(schedule: BusinessSchedule): string {
  return schedule.days
    .map(
      (day, index) =>
        `${dayNames[index]} ${day.open ? `${day.start}–${day.end}` : "ปิด"}`,
    )
    .join("; ");
}
export function openingStatus(value: unknown, zone: string, now = new Date()) {
  if (!value) return { known: false, open: null, timeZone: zone };
  const schedule = validateSchedule(value, zone);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(
    parts.find((p) => p.type === "weekday")!.value,
  );
  const time = `${parts.find((p) => p.type === "hour")!.value}:${parts.find((p) => p.type === "minute")!.value}`,
    hours = schedule.days[day];
  return {
    known: true,
    day: dayNames[day],
    start: hours.start,
    end: hours.end,
    open: hours.open && time >= hours.start && time < hours.end,
    timeZone: zone,
    evaluatedAt: now.toISOString(),
  };
}

import type { AxiosError } from "axios";
import type {
  BulkDayStatus,
  DayStatusValue,
  HalfStatus,
} from "../../../api/attendanceApi";

export type BadgeTone = "green" | "amber" | "gray" | "red" | "blue" | "teal";

export const PAGE_SIZE = 50;

export const errorMessage = (
  error: unknown,
  fallback = "The request could not be completed.",
) =>
  (error as AxiosError<{ message?: string }>).response?.data?.message ||
  fallback;

/** Attendance dates are Asia/Kolkata business dates. */
export const todayInIndia = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

export const formatDateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Kolkata",
      }).format(new Date(value))
    : "—";

export const statusMeta: Record<
  DayStatusValue,
  { label: string; tone: BadgeTone }
> = {
  PRESENT: { label: "Present", tone: "green" },
  HALF_DAY: { label: "Half day", tone: "amber" },
  ABSENT: { label: "Absent", tone: "red" },
  HOLIDAY: { label: "Holiday", tone: "blue" },
  WEEK_OFF: { label: "Week off", tone: "gray" },
  PAID_LEAVE: { label: "Paid leave", tone: "teal" },
};

export const dayStatusOptions: { value: "" | BulkDayStatus; label: string }[] =
  [
    { value: "", label: "—" },
    { value: "HOLIDAY", label: "Holiday" },
    { value: "WEEK_OFF", label: "Week off" },
    { value: "PAID_LEAVE", label: "Paid leave" },
  ];

/** Live preview text for the bulk-marking panel. */
export const bulkPreview = (
  first: HalfStatus,
  second: HalfStatus,
  dayStatus: "" | BulkDayStatus,
) => {
  if (dayStatus === "HOLIDAY") return "Holiday (A + A)";
  if (dayStatus === "WEEK_OFF") return "Week off (A + A)";
  if (dayStatus === "PAID_LEAVE") return "Paid leave (P + P)";
  const outcome =
    first === "P" && second === "P"
      ? "Present (full day)"
      : first === "A" && second === "A"
        ? "Absent"
        : "Half day";
  return `${first} + ${second} → ${outcome}`;
};

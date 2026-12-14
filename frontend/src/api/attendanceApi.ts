import api from "./axios";

export type HalfStatus = "P" | "A";
export type DayStatusValue =
  | "PRESENT"
  | "HALF_DAY"
  | "ABSENT"
  | "HOLIDAY"
  | "WEEK_OFF"
  | "PAID_LEAVE";
export type BulkDayStatus = "HOLIDAY" | "WEEK_OFF" | "PAID_LEAVE";
export type AttendanceType = "AUTO" | "MANUAL";

export type AttendanceRecord = {
  attendance_id: number;
  emp_number: string;
  emp_name: string;
  department: string;
  attendance_date: string;
  shift_name: string | null;
  first_half_status: HalfStatus;
  second_half_status: HalfStatus;
  status: DayStatusValue;
  in_time: string | null;
  out_time: string | null;
  attendance_type: AttendanceType;
  last_updated_by: string;
};

export type AttendanceFilterOptions = {
  departments: string[];
  shifts: { shift_id: number; shift_name: string }[];
};

export type AttendanceQuery = {
  from: string;
  to: string;
  department?: string;
  shift_id?: string;
  page: number;
  limit: number;
};

export type AttendanceList = {
  data: AttendanceRecord[];
  total: number;
  pagination: { page: number; limit: number; total: number; pages: number };
};

export type BulkMarkPayload = {
  attendance_ids: number[];
  first_half_status?: HalfStatus;
  second_half_status?: HalfStatus;
  day_status?: BulkDayStatus;
};

export type SchedulerSettings = {
  run_time: string;
  is_active: boolean;
  last_updated_by?: string;
  last_updated_time?: string;
};

export type SchedulerLog = {
  sch_id: number;
  sch_start: string;
  sch_end: string | null;
  sch_duration: number | null;
  run_date: string;
  records_created: number;
  run_status: "RUNNING" | "SUCCESS" | "FAILED";
  error_message: string | null;
};

export type SchedulerRunResult = {
  sch_id: number;
  run_date: string;
  records_created: number;
  run_status: string;
};

export const getAttendanceFilters = async () =>
  (await api.get<{ data: AttendanceFilterOptions }>("/attendance/filters")).data
    .data;

export const getAttendance = async (params: AttendanceQuery) =>
  (await api.get<AttendanceList>("/attendance", { params })).data;

export const bulkMarkAttendance = async (payload: BulkMarkPayload) =>
  (
    await api.put<{ message: string; data: AttendanceRecord[] }>(
      "/attendance/bulk-mark",
      payload,
    )
  ).data;

export const updateAttendanceTimes = async (
  attendanceId: number,
  payload: { in_time: string; out_time: string },
) =>
  (
    await api.put<{ data: AttendanceRecord }>(
      `/attendance/${attendanceId}/times`,
      payload,
    )
  ).data.data;

export const getSchedulerSettings = async () =>
  (await api.get<{ data: SchedulerSettings }>("/attendance/scheduler/settings"))
    .data.data;

export const saveSchedulerSettings = async (payload: {
  run_time: string;
  is_active: boolean;
}) =>
  (
    await api.put<{ data: SchedulerSettings }>(
      "/attendance/scheduler/settings",
      payload,
    )
  ).data.data;

export const runAttendanceScheduler = async (runDate: string) =>
  (
    await api.post<{ message: string; data: SchedulerRunResult }>(
      "/attendance/scheduler/run",
      { run_date: runDate },
    )
  ).data;

export const getSchedulerLog = async (limit = 5) =>
  (
    await api.get<{ data: SchedulerLog[] }>("/attendance/scheduler/log", {
      params: { limit },
    })
  ).data.data;

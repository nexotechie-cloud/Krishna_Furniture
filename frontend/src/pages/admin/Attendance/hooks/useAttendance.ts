import { useCallback, useEffect, useRef, useState } from "react";
import {
  bulkMarkAttendance,
  getAttendance,
  getAttendanceFilters,
  updateAttendanceTimes,
} from "../../../../api/attendanceApi";
import type {
  AttendanceFilterOptions,
  AttendanceRecord,
  BulkDayStatus,
  HalfStatus,
} from "../../../../api/attendanceApi";
import { useToast } from "../../../../components/common/Toast";
import { PAGE_SIZE, errorMessage, todayInIndia } from "../attendanceHelpers";

export type AttendanceFilterValues = {
  department: string;
  shiftId: string;
  from: string;
  to: string;
};
export type SaveTimesResult = { ok: true } | { ok: false; message: string };

export function useAttendance() {
  const toast = useToast();
  const today = todayInIndia();
  const [options, setOptions] = useState<AttendanceFilterOptions>({
    departments: [],
    shifts: [],
  });
  const [filters, setFilters] = useState<AttendanceFilterValues>({
    department: "",
    shiftId: "",
    from: today,
    to: today,
  });
  const [applied, setApplied] = useState<AttendanceFilterValues>(filters);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [rows, setRows] = useState<AttendanceRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkError, setBulkError] = useState("");
  const [applying, setApplying] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await getAttendance({
        from: applied.from,
        to: applied.to,
        department: applied.department || undefined,
        shift_id: applied.shiftId || undefined,
        page,
        limit: PAGE_SIZE,
      });
      if (id !== requestId.current) return;
      setRows(result.data);
      setTotal(result.total);
      setPages(Math.max(1, result.pagination.pages));
    } catch (err) {
      if (id !== requestId.current) return;
      setRows([]);
      setTotal(0);
      setPages(1);
      setError(errorMessage(err, "Unable to load attendance."));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [applied, page]);

  // Fetches and state updates occur after the API promise resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  useEffect(() => {
    getAttendanceFilters()
      .then(setOptions)
      .catch((err) =>
        toast.error(errorMessage(err, "Unable to load filter options.")),
      );
  }, [toast]);

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setBulkError("");
  }, []);
  const loadAttendance = () => {
    setApplied(filters);
    setPage(1);
    clearSelection();
    setReloadKey((key) => key + 1);
  };
  const goToPage = (next: number) => {
    setPage(Math.min(Math.max(1, next), pages));
    clearSelection();
  };

  const toggleRow = (id: number) => {
    setBulkError("");
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    setBulkError("");
    setSelected((current) =>
      rows.length > 0 && rows.every((row) => current.has(row.attendance_id))
        ? new Set()
        : new Set(rows.map((row) => row.attendance_id)),
    );
  };

  const saveTimes = async (
    id: number,
    inTime: string,
    outTime: string,
  ): Promise<SaveTimesResult> => {
    try {
      const updated = await updateAttendanceTimes(id, {
        in_time: inTime,
        out_time: outTime,
      });
      setRows((current) =>
        current.map((row) => (row.attendance_id === id ? updated : row)),
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, message: errorMessage(err) };
    }
  };

  const applyBulk = async (
    first: HalfStatus,
    second: HalfStatus,
    dayStatus: "" | BulkDayStatus,
  ) => {
    if (selected.size === 0) {
      setBulkError("Select at least one employee first");
      return;
    }
    setApplying(true);
    try {
      const response = await bulkMarkAttendance({
        attendance_ids: [...selected],
        ...(dayStatus
          ? { day_status: dayStatus }
          : { first_half_status: first, second_half_status: second }),
      });
      toast.success(`**${response.data.length} record(s)** updated.`);
      clearSelection();
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setApplying(false);
    }
  };

  return {
    options,
    filters,
    setFilters,
    loadAttendance,
    rows,
    total,
    page,
    pages,
    loading,
    error,
    reload: () => setReloadKey((key) => key + 1),
    goToPage,
    selected,
    toggleRow,
    toggleAll,
    bulkError,
    applying,
    applyBulk,
    saveTimes,
  };
}

import type { AttendanceFilterOptions } from "../../../../api/attendanceApi";
import type { AttendanceFilterValues } from "../hooks/useAttendance";
import { Button, Card, Field, Select } from "./AttendanceUi";

type Props = {
  filters: AttendanceFilterValues;
  onChange: (filters: AttendanceFilterValues) => void;
  options: AttendanceFilterOptions;
  onLoad: () => void;
  loading: boolean;
};

const AttendanceFilters = ({
  filters,
  onChange,
  options,
  onLoad,
  loading,
}: Props) => {
  const set = (key: keyof AttendanceFilterValues) => (value: string) =>
    onChange({ ...filters, [key]: value });
  return (
    <Card className="attendance-filter-card">
      <div className="filter-heading">
        <div>
          <strong>Attendance filters</strong>
          <span>Filter records by date range, department and shift.</span>
        </div>
      </div>
      <div className="attendance-filter-grid">
        <Select
          label="Department"
          value={filters.department}
          onChange={set("department")}
          options={[
            { value: "", label: "All departments" },
            ...options.departments.map((name) => ({
              value: name,
              label: name,
            })),
          ]}
        />
        <Select
          label="Shift code"
          value={filters.shiftId}
          onChange={set("shiftId")}
          options={[
            { value: "", label: "All shifts" },
            ...options.shifts.map((shift) => ({
              value: String(shift.shift_id),
              label: shift.shift_name,
            })),
          ]}
        />
        <Field
          label="From date"
          type="date"
          value={filters.from}
          onChange={set("from")}
        />
        <Field
          label="To date"
          type="date"
          value={filters.to}
          onChange={set("to")}
        />
      </div>
      <div className="filter-actions">
        <Button onClick={onLoad} disabled={loading}>
          Load
        </Button>
      </div>
    </Card>
  );
};

export default AttendanceFilters;

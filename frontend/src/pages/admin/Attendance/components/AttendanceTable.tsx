import { useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import type {
  AttendanceRecord,
  HalfStatus,
} from "../../../../api/attendanceApi";
import type { SaveTimesResult } from "../hooks/useAttendance";
import { formatDate, statusMeta } from "../attendanceHelpers";
import { Badge, Button, Card, EmptyState, Pagination } from "./AttendanceUi";

const COLUMNS = [
  "Emp no",
  "Name",
  "Date",
  "Shift",
  "1st half",
  "2nd half",
  "Day status",
  "In time",
  "Out time",
  "Type",
  "Updated by",
];

type RowProps = {
  record: AttendanceRecord;
  selected: boolean;
  readOnly: boolean;
  onToggle: (id: number) => void;
  onSaveTimes: (
    id: number,
    inTime: string,
    outTime: string,
  ) => Promise<SaveTimesResult>;
};

const HalfBadge = ({
  value,
  status,
}: {
  value: HalfStatus;
  status: AttendanceRecord["status"];
}) => (
  <Badge
    tone={
      value === "P"
        ? "green"
        : status === "HOLIDAY" || status === "WEEK_OFF"
          ? "gray"
          : "red"
    }
  >
    {value}
  </Badge>
);

const AttendanceRow = ({
  record,
  selected,
  readOnly,
  onToggle,
  onSaveTimes,
}: RowProps) => {
  const [inTime, setInTime] = useState(record.in_time ?? "");
  const [outTime, setOutTime] = useState(record.out_time ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const meta = statusMeta[record.status];

  const commit = async () => {
    if (busy.current) return;
    if (
      inTime === (record.in_time ?? "") &&
      outTime === (record.out_time ?? "")
    )
      return;
    busy.current = true;
    setSaving(true);
    const result = await onSaveTimes(record.attendance_id, inTime, outTime);
    busy.current = false;
    setSaving(false);
    // On success the parent replaces this record from the API response and the row is re-keyed.
    if (!result.ok) setError(result.message);
  };

  // Moving from In to Out inside the same row must not trigger a save of a half-filled pair.
  const onBlur = (event: FocusEvent<HTMLInputElement>) => {
    const next = event.relatedTarget as HTMLElement | null;
    if (next?.dataset.timePair === String(record.attendance_id)) return;
    void commit();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void commit();
    }
  };
  const timeInput = (
    label: string,
    value: string,
    setValue: (value: string) => void,
  ) => (
    <input
      type="time"
      className={`att-time-input${error ? " has-error" : ""}`}
      value={value}
      disabled={readOnly || saving}
      aria-label={`${label} for ${record.emp_number}`}
      aria-invalid={Boolean(error)}
      data-time-pair={record.attendance_id}
      onChange={(event) => {
        setValue(event.target.value);
        setError("");
      }}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
  );

  return (
    <>
      <tr
        className={`${selected ? "is-selected" : ""}${error ? " has-error" : ""}`}
      >
        <td>
          <input
            type="checkbox"
            checked={selected}
            disabled={readOnly}
            onChange={() => onToggle(record.attendance_id)}
            aria-label={`Select ${record.emp_name}`}
          />
        </td>
        <td>
          <strong>{record.emp_number}</strong>
        </td>
        <td>{record.emp_name}</td>
        <td>{formatDate(record.attendance_date)}</td>
        <td>{record.shift_name || "—"}</td>
        <td>
          <HalfBadge value={record.first_half_status} status={record.status} />
        </td>
        <td>
          <HalfBadge value={record.second_half_status} status={record.status} />
        </td>
        <td>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </td>
        <td>{timeInput("In time", inTime, setInTime)}</td>
        <td>{timeInput("Out time", outTime, setOutTime)}</td>
        <td>
          <Badge tone={record.attendance_type === "MANUAL" ? "blue" : "gray"}>
            {record.attendance_type === "MANUAL" ? "Manual" : "Auto"}
          </Badge>
        </td>
        <td>{record.last_updated_by}</td>
      </tr>
      {error && (
        <tr className="att-error-row">
          <td colSpan={COLUMNS.length + 1}>
            <small className="error" role="alert">
              {error}
            </small>
          </td>
        </tr>
      )}
    </>
  );
};

type Props = {
  rows: AttendanceRecord[];
  total: number;
  page: number;
  pages: number;
  loading: boolean;
  error: string;
  selected: Set<number>;
  readOnly: boolean;
  onToggle: (id: number) => void;
  onToggleAll: () => void;
  onSaveTimes: RowProps["onSaveTimes"];
  onPage: (page: number) => void;
  onRetry: () => void;
};

const AttendanceTable = ({
  rows,
  total,
  page,
  pages,
  loading,
  error,
  selected,
  readOnly,
  onToggle,
  onToggleAll,
  onSaveTimes,
  onPage,
  onRetry,
}: Props) => {
  const allSelected =
    rows.length > 0 && rows.every((row) => selected.has(row.attendance_id));
  return (
    <Card className="hrms-table-card attendance-card">
      <div className="table-caption">
        <div>
          <strong>Current attendance</strong>
          <span>{total} matching records</span>
        </div>
      </div>
      {loading ? (
        <div className="loading-state" role="status">
          <i />
          Loading attendance…
        </div>
      ) : error ? (
        <div className="hrms-empty att-error-state" role="alert">
          <strong>Unable to load attendance</strong>
          <span>{error}</span>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="table-wrap attendance-grid-table">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    disabled={readOnly || rows.length === 0}
                    onChange={onToggleAll}
                    aria-label="Select all rows"
                  />
                </th>
                {COLUMNS.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((record) => (
                <AttendanceRow
                  key={`${record.attendance_id}-${record.in_time}-${record.out_time}`}
                  record={record}
                  selected={selected.has(record.attendance_id)}
                  readOnly={readOnly}
                  onToggle={onToggle}
                  onSaveTimes={onSaveTimes}
                />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <EmptyState
              title="No attendance for these dates"
              copy="Adjust the filters and load again."
            />
          )}
        </div>
      )}
      <Pagination
        page={page}
        pages={pages}
        total={total}
        onPage={onPage}
        disabled={loading}
      />
    </Card>
  );
};

export default AttendanceTable;

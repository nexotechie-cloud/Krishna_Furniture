import { useState } from "react";
import type { BulkDayStatus, HalfStatus } from "../../../../api/attendanceApi";
import { bulkPreview, dayStatusOptions } from "../attendanceHelpers";
import { Badge, Button, Card, Select } from "./AttendanceUi";

type Props = {
  selectedCount: number;
  error: string;
  applying: boolean;
  onApply: (
    first: HalfStatus,
    second: HalfStatus,
    dayStatus: "" | BulkDayStatus,
  ) => void;
};

const halfOptions = [
  { value: "P", label: "P — Present" },
  { value: "A", label: "A — Absent" },
];

const BulkMarkPanel = ({ selectedCount, error, applying, onApply }: Props) => {
  const [first, setFirst] = useState<HalfStatus>("P");
  const [second, setSecond] = useState<HalfStatus>("P");
  const [dayStatus, setDayStatus] = useState<"" | BulkDayStatus>("");

  return (
    <Card className="bulk-mark-card">
      <div className="filter-heading">
        <div>
          <strong>Bulk marking</strong>
          <span>
            Tick employees in the grid, then apply a half-day or day status to
            all of them.
          </span>
        </div>
        <Badge tone={selectedCount ? "green" : "gray"}>
          {selectedCount} selected
        </Badge>
      </div>
      <div className="bulk-mark-grid">
        <Select
          label="First half"
          value={first}
          disabled={Boolean(dayStatus)}
          onChange={(value) => setFirst(value as HalfStatus)}
          options={halfOptions}
        />
        <Select
          label="Second half"
          value={second}
          disabled={Boolean(dayStatus)}
          onChange={(value) => setSecond(value as HalfStatus)}
          options={halfOptions}
        />
        <Select
          label="Day status"
          value={dayStatus}
          onChange={(value) => setDayStatus(value as "" | BulkDayStatus)}
          options={dayStatusOptions.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
        />
        <div className="field bulk-preview-field">
          <span>Preview</span>
          <div className="bulk-preview" aria-live="polite">
            {bulkPreview(first, second, dayStatus)}
          </div>
        </div>
        <Button
          onClick={() => onApply(first, second, dayStatus)}
          disabled={applying}
        >
          {applying ? "Applying…" : "Apply to selected"}
        </Button>
      </div>
      {error && (
        <small className="error bulk-error" role="alert">
          {error}
        </small>
      )}
    </Card>
  );
};

export default BulkMarkPanel;

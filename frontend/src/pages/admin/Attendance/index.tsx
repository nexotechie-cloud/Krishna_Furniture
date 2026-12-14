import { useState } from "react";
import { useAuth } from "../../../auth/AuthContext";
import AttendanceFilters from "./components/AttendanceFilters";
import AttendanceTable from "./components/AttendanceTable";
import { Button } from "./components/AttendanceUi";
import BulkMarkPanel from "./components/BulkMarkPanel";
import SchedulerModal from "./components/SchedulerModal";
import { useAttendance } from "./hooks/useAttendance";
import "./Attendance.css";

const AttendancePage = () => {
  const { auth } = useAuth();
  const canEdit = Boolean(auth?.permissions.includes("pages.attendance.edit"));
  const attendance = useAttendance();
  const [schedulerOpen, setSchedulerOpen] = useState(false);

  return (
    <div className="hrms-att">
      <div className="page-title">
        <div>
          <p className="eyebrow">HUMAN RESOURCES</p>
          <h1>Attendance</h1>
          <p>
            Load, review and update daily attendance using employee and shift
            records.
          </p>
        </div>
        {canEdit && (
          <Button
            variant="secondary"
            icon="clock"
            onClick={() => setSchedulerOpen(true)}
          >
            Scheduler
          </Button>
        )}
      </div>

      <AttendanceFilters
        filters={attendance.filters}
        onChange={attendance.setFilters}
        options={attendance.options}
        onLoad={attendance.loadAttendance}
        loading={attendance.loading}
      />
      {canEdit && (
        <BulkMarkPanel
          selectedCount={attendance.selected.size}
          error={attendance.bulkError}
          applying={attendance.applying}
          onApply={(first, second, day) =>
            void attendance.applyBulk(first, second, day)
          }
        />
      )}
      <AttendanceTable
        rows={attendance.rows}
        total={attendance.total}
        page={attendance.page}
        pages={attendance.pages}
        loading={attendance.loading}
        error={attendance.error}
        selected={attendance.selected}
        readOnly={!canEdit}
        onToggle={attendance.toggleRow}
        onToggleAll={attendance.toggleAll}
        onSaveTimes={attendance.saveTimes}
        onPage={attendance.goToPage}
        onRetry={attendance.reload}
      />
      {schedulerOpen && (
        <SchedulerModal onClose={() => setSchedulerOpen(false)} />
      )}
    </div>
  );
};

export default AttendancePage;

import { useEffect } from "react";
import { formatDate, formatDateTime, todayInIndia } from "../attendanceHelpers";
import { useScheduler } from "../hooks/useScheduler";
import { Badge, Button, Card, Field, Icon } from "./AttendanceUi";

const logTone = { SUCCESS: "green", FAILED: "red", RUNNING: "amber" } as const;

const SchedulerModal = ({ onClose }: { onClose: () => void }) => {
  const s = useScheduler();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Card className="modal hrms-modal scheduler-modal">
        <button
          type="button"
          className="modal-close"
          aria-label="Close"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
        <p className="eyebrow">ATTENDANCE</p>
        <h2>Scheduler</h2>
        <p>
          Creates each day's attendance rows for active employees. The run time
          is read from the database every minute.
        </p>
        {s.loading ? (
          <div className="loading-state" role="status">
            <i />
            Loading scheduler…
          </div>
        ) : (
          <>
            <div className="scheduler-grid">
              <Field
                label="Run time (IST)"
                type="time"
                value={s.runTime}
                onChange={s.setRunTime}
              />
              <label className="field">
                <span>Scheduler status</span>
                <span className="switch-row">
                  <input
                    type="checkbox"
                    role="switch"
                    className="switch"
                    checked={s.isActive}
                    onChange={(event) => s.setIsActive(event.target.checked)}
                  />
                  <em>{s.isActive ? "Active" : "Inactive"}</em>
                </span>
              </label>
              <Button onClick={() => void s.save()} disabled={s.saving}>
                {s.saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
            <div className="scheduler-grid run-now">
              <Field
                label="Run for date"
                type="date"
                value={s.runDate}
                max={todayInIndia()}
                onChange={s.setRunDate}
              />
              <span />
              <Button
                variant="secondary"
                onClick={() => void s.runNow()}
                disabled={s.running}
              >
                {s.running ? "Running…" : "Run now"}
              </Button>
            </div>
            {s.error && (
              <small className="error" role="alert">
                {s.error}
              </small>
            )}
            <h4 className="scheduler-log-title">Last 5 runs</h4>
            <div className="table-wrap scheduler-log">
              <table>
                <thead>
                  <tr>
                    <th>Run date</th>
                    <th>Started (IST)</th>
                    <th>Seconds</th>
                    <th>Created</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {s.logs.map((log) => (
                    <tr key={log.sch_id} title={log.error_message ?? undefined}>
                      <td>{formatDate(log.run_date)}</td>
                      <td>{formatDateTime(log.sch_start)}</td>
                      <td>{log.sch_duration ?? "—"}</td>
                      <td>{log.records_created}</td>
                      <td>
                        <Badge tone={logTone[log.run_status]}>
                          {log.run_status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {s.logs.length === 0 && (
                <div className="hrms-empty">
                  <span>No scheduler runs yet.</span>
                </div>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default SchedulerModal;

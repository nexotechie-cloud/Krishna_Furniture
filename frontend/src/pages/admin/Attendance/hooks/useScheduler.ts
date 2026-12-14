import { useCallback, useEffect, useState } from "react";
import {
  getSchedulerLog,
  getSchedulerSettings,
  runAttendanceScheduler,
  saveSchedulerSettings,
} from "../../../../api/attendanceApi";
import type { SchedulerLog } from "../../../../api/attendanceApi";
import { useToast } from "../../../../components/common/Toast";
import { errorMessage, todayInIndia } from "../attendanceHelpers";

export function useScheduler() {
  const toast = useToast();
  const [runTime, setRunTime] = useState("01:00");
  const [isActive, setIsActive] = useState(true);
  const [runDate, setRunDate] = useState(todayInIndia());
  const [logs, setLogs] = useState<SchedulerLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const refreshLogs = useCallback(async () => {
    setLogs(await getSchedulerLog(5));
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getSchedulerSettings(), getSchedulerLog(5)])
      .then(([settings, log]) => {
        if (!active) return;
        setRunTime(settings.run_time.slice(0, 5));
        setIsActive(settings.is_active);
        setLogs(log);
      })
      .catch((err) => {
        if (active)
          setError(errorMessage(err, "Unable to load scheduler settings."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const settings = await saveSchedulerSettings({
        run_time: runTime,
        is_active: isActive,
      });
      setRunTime(settings.run_time.slice(0, 5));
      setIsActive(settings.is_active);
      toast.success("Scheduler settings saved.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runNow = async () => {
    setRunning(true);
    setError("");
    try {
      const response = await runAttendanceScheduler(runDate);
      toast.success(response.message);
      await refreshLogs();
    } catch (err) {
      setError(errorMessage(err));
      void refreshLogs().catch(() => undefined);
    } finally {
      setRunning(false);
    }
  };

  return {
    runTime,
    setRunTime,
    isActive,
    setIsActive,
    runDate,
    setRunDate,
    logs,
    loading,
    saving,
    running,
    error,
    save,
    runNow,
  };
}

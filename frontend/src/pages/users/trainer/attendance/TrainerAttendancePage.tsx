import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Header from "../../../../components/layout/Header";
import Sidebar from "../../../../components/layout/Sidebar";
import Footer from "../../../../components/layout/Footer";
import {
  trainerApi,
  type AttendanceDetail,
  type AttendanceEntry,
  type AttendanceSessionHistory,
  type AttendanceStatus,
} from "../../../../api/users/trainer.api";
import {
  ATTENDANCE_LIMITS,
  ATTENDANCE_STATUSES,
} from "./attendance.constants";

const manilaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Today in Manila, read at the moment it is needed. The page can stay open
// past midnight, and the server decides what a past session is by this date.
function manilaToday() {
  return manilaDate.format(new Date());
}

// How often an open page checks whether the date has changed.
const TODAY_CHECK_MS = 30_000;

export default function TrainerAttendancePage() {
  const [today, setToday] = useState(manilaToday);
  const [batches, setBatches] = useState<
    Awaited<ReturnType<typeof trainerApi.attendanceBatches>>
  >([]);
  const [batchId, setBatchId] = useState("");
  const [date, setDate] = useState(manilaToday);
  const [detail, setDetail] = useState<AttendanceDetail | null>(null);
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [hours, setHours] = useState(0);
  const [topics, setTopics] = useState("");
  const [sessions, setSessions] = useState<
    Awaited<ReturnType<typeof trainerApi.attendanceSessions>>["sessions"]
  >([]);
  const [missingDates, setMissingDates] = useState<string[]>([]);
  const [summary, setSummary] = useState<Awaited<
    ReturnType<typeof trainerApi.attendanceSummary>
  > | null>(null);
  const [reason, setReason] = useState("");
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AttendanceSessionHistory[] | null>(
    null,
  );
  const [loadingHistory, setLoadingHistory] = useState(false);
  // The batch and date last asked for, and the number of that load. Answers to
  // an earlier load are ignored.
  const selection = useRef({ batchId: "", date: manilaToday() });
  const latestLoad = useRef(0);

  const loadSession = useCallback(
    async (id: string, selectedDate: string, batchReadOnly?: boolean) => {
      if (!id) return;
      const load = ++latestLoad.current;
      const isStale = () => load !== latestLoad.current;
      const batchChanged = selection.current.batchId !== id;
      selection.current = { batchId: id, date: selectedDate };
      setLoading(true);
      setError(null);
      // Nothing from the earlier date stays on screen while this one loads,
      // or after it fails.
      setDetail(null);
      setEntries([]);
      setHours(0);
      setTopics("");
      setReason("");
      setHistory(null);
      if (batchChanged) {
        setSessions([]);
        setMissingDates([]);
        setSummary(null);
      }
      try {
        const [nextSessions, nextSummary] = await Promise.all([
          trainerApi.attendanceSessions(id),
          trainerApi.attendanceSummary(id),
        ]);
        if (isStale()) return;
        setSessions(nextSessions.sessions);
        setMissingDates(nextSessions.missingDates);
        setSummary(nextSummary);
        let sessionDate = selectedDate;
        const isReadOnly =
          batchReadOnly ??
          batches.find((batch) => batch.id === id)?.status !== "ONGOING";
        if (
          isReadOnly &&
          !nextSessions.sessions.some((session) => session.date === sessionDate)
        ) {
          const latestSavedSession = nextSessions.sessions[0];
          if (!latestSavedSession) {
            throw new Error("This read-only batch has no saved sessions.");
          }
          sessionDate = latestSavedSession.date;
          selection.current = { batchId: id, date: sessionDate };
          setDate(sessionDate);
        }
        const params = new URLSearchParams(window.location.search);
        params.set("batch", id);
        params.set("date", sessionDate);
        window.history.replaceState(null, "", `?${params.toString()}`);
        const nextDetail = await trainerApi.attendanceSession(id, sessionDate);
        if (isStale()) return;
        setDetail(nextDetail);
        setEntries(nextDetail.entries);
        setHours(nextDetail.session?.hours ?? nextDetail.suggestedHours);
        setTopics(nextDetail.session?.topics ?? "");
      } catch (reasonValue) {
        if (isStale()) return;
        setError(
          reasonValue instanceof Error
            ? reasonValue.message
            : "Unable to load attendance.",
        );
      } finally {
        if (!isStale()) setLoading(false);
      }
    },
    [batches],
  );

  // After a save or a delete: load what is selected now, which may have changed
  // while the request was running.
  const reloadSelected = () =>
    loadSession(selection.current.batchId, selection.current.date);

  // Keep today current while the page is open: on a timer, and as soon as the
  // trainer comes back to the tab. The date picker limit and the reason box
  // for a past session follow it.
  useEffect(() => {
    const refresh = () => setToday(manilaToday());
    const timer = window.setInterval(refresh, TODAY_CHECK_MS);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedBatch = params.get("batch");
    const requestedDate = params.get("date");
    trainerApi
      .attendanceBatches()
      .then((items) => {
        setBatches(items);
        const selected =
          items.find((item) => item.id === requestedBatch) ?? items[0];
        if (selected) {
          const selectedDate =
            requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
              ? requestedDate
              : manilaToday();
          setBatchId(selected.id);
          setDate(selectedDate);
          void loadSession(
            selected.id,
            selectedDate,
            selected.status !== "ONGOING",
          );
        } else {
          setLoading(false);
        }
      })
      .catch((reasonValue) => {
        setError(
          reasonValue instanceof Error
            ? reasonValue.message
            : "Unable to load batches.",
        );
        setLoading(false);
      });
    // The initial batch load intentionally runs once; later changes call loadSession directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(
    () =>
      entries.reduce(
        (result, entry) => {
          if (entry.status) result[entry.status] += 1;
          return result;
        },
        { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 },
      ),
    [entries],
  );

  const isDirty = useMemo(() => {
    if (!detail) return false;
    if (hours !== (detail.session?.hours ?? detail.suggestedHours)) return true;
    if (topics !== (detail.session?.topics ?? "")) return true;
    return entries.some((entry) => {
      const saved = detail.entries.find(
        (savedEntry) => savedEntry.enrollmentId === entry.enrollmentId,
      );
      return (
        entry.status !== (saved?.status ?? null) ||
        entry.remark !== (saved?.remark ?? "")
      );
    });
  }, [detail, entries, hours, topics]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const setAllPresent = () =>
    setEntries((current) =>
      current.map((entry) =>
        entry.readOnly ? entry : { ...entry, status: "PRESENT" },
      ),
    );
  const updateEntry = (
    enrollmentId: string,
    update: Partial<AttendanceEntry>,
  ) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.enrollmentId === enrollmentId ? { ...entry, ...update } : entry,
      ),
    );
  };

  const save = async () => {
    if (!detail || entries.some((entry) => !entry.status)) {
      setError("Every enrolled trainee must have a status before saving.");
      return;
    }
    // The date may have changed since the timer last looked. A session that
    // just became a past one needs a reason, so show the box first.
    const now = manilaToday();
    setToday(now);
    if (date < now && reason.trim().length < ATTENDANCE_LIMITS.minCorrectionReasonLength) {
      setError(
        `This session is now in the past. Give a reason of at least ${ATTENDANCE_LIMITS.minCorrectionReasonLength} characters.`,
      );
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await trainerApi.saveAttendance(batchId, {
        sessionDate: date,
        hours,
        topics,
        entries: entries.map((entry) => ({
          enrollmentId: entry.enrollmentId,
          status: entry.status,
          remark: entry.remark || undefined,
        })),
        reason: reason || undefined,
        expectedUpdatedAt: detail.session?.updatedAt,
      });
      setMessage(
        `Attendance saved at ${new Date(result.updatedAt).toLocaleTimeString()}.`,
      );
      await reloadSelected();
    } catch (reasonValue) {
      setError(
        reasonValue instanceof Error
          ? reasonValue.message
          : "Unable to save attendance.",
      );
    } finally {
      setSaving(false);
    }
  };

  const printSheet = () => window.print();
  const exportAttendance = async () => {
    try {
      const blob = await trainerApi.downloadAttendanceExport(
        batchId,
        exportFrom || undefined,
        exportTo || undefined,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance-${batchId}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (reasonValue) {
      setError(
        reasonValue instanceof Error
          ? reasonValue.message
          : "Unable to export attendance.",
      );
    }
  };
  const chooseDate = (nextDate: string) => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved attendance changes?")
    ) {
      return;
    }
    setDate(nextDate);
    void loadSession(batchId, nextDate, detail?.readOnly);
  };
  const chooseBatch = (nextBatchId: string) => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved attendance changes?")
    ) {
      return;
    }
    setBatchId(nextBatchId);
    const nextBatch = batches.find((batch) => batch.id === nextBatchId);
    void loadSession(nextBatchId, date, nextBatch?.status !== "ONGOING");
  };
  const discardChanges = () => {
    if (!detail) return;
    setEntries(detail.entries);
    setHours(detail.session?.hours ?? detail.suggestedHours);
    setTopics(detail.session?.topics ?? "");
    setReason("");
  };
  const loadHistory = async () => {
    if (!detail?.session) return;
    setLoadingHistory(true);
    setError(null);
    const load = latestLoad.current;
    try {
      const rows = await trainerApi.attendanceHistory(batchId, date);
      if (load === latestLoad.current) setHistory(rows);
    } catch (reasonValue) {
      setError(
        reasonValue instanceof Error
          ? reasonValue.message
          : "Unable to load session history.",
      );
    } finally {
      setLoadingHistory(false);
    }
  };
  const deleteEmptySession = async () => {
    if (!detail?.session || !window.confirm("Delete this empty session?")) {
      return;
    }
    setError(null);
    try {
      await trainerApi.deleteAttendanceSession(batchId, date);
      setMessage("Empty session deleted.");
      await reloadSelected();
    } catch (reasonValue) {
      setError(
        reasonValue instanceof Error
          ? reasonValue.message
          : "Unable to delete session.",
      );
    }
  };
  const confirmLeave = (event: MouseEvent<HTMLDivElement>) => {
    if (!isDirty || !(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    const href = link?.getAttribute("href");
    if (!href || new URL(href, window.location.href).href === window.location.href) {
      return;
    }
    if (!window.confirm("Discard your unsaved attendance changes?")) {
      event.preventDefault();
    }
  };
  const selectedBatch = batches.find((batch) => batch.id === batchId);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <style>{`@media print { .attendance-interactive { display: none !important; } #attendance-print-sheet { display: block !important; } } #attendance-print-sheet { display: none; }`}</style>
      {detail?.session && (
        <div id="attendance-print-sheet" className="p-8 text-slate-950">
          {isDirty && (
            <p className="mb-4 border border-amber-400 p-2 text-sm">
              Unsaved changes are not included in this print; showing the saved
              session.
            </p>
          )}
          <h1 className="text-2xl font-bold">MCCTEST Attendance Sheet</h1>
          <p>{detail.batch.programName} · {detail.batch.name}</p>
          <p>{detail.date} · {detail.session?.hours ?? detail.suggestedHours} hours</p>
          <p className="mt-3">
            Present {detail.counts.PRESENT} · Absent {detail.counts.ABSENT} · Late{" "}
            {detail.counts.LATE} · Excused {detail.counts.EXCUSED}
          </p>
          <table className="mt-5 w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border px-2 py-2 text-left">Trainee</th>
                <th className="border px-2 py-2 text-left">Status</th>
                <th className="border px-2 py-2 text-left">Remark</th>
              </tr>
            </thead>
            <tbody>
              {detail.entries.map((entry) => (
                <tr key={entry.enrollmentId}>
                  <td className="border px-2 py-2">{entry.traineeName}</td>
                  <td className="border px-2 py-2">{entry.status ?? ""}</td>
                  <td className="border px-2 py-2">{entry.remark}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-12 border-t border-slate-700 pt-2">
            Trainer signature
          </p>
        </div>
      )}
      <div
        className="attendance-interactive flex min-h-screen flex-col"
        onClickCapture={confirmLeave}
      >
      <Header />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar variant="trainer" />
        <main className="min-w-0 flex-1 bg-slate-50">
          <div className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
            <div className="mb-8 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-800">
                  Trainer Portal
                </p>
                <h1 className="mt-2 text-3xl font-bold text-slate-950">
                  Attendance
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Record training attendance and hours for your ongoing batches.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={printSheet}
                  disabled={!detail?.session}
                  className="border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Print sheet
                </button>
                {batchId && (
                  <button
                    type="button"
                    onClick={() => void exportAttendance()}
                    className="border border-blue-900 bg-blue-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Export Excel
                  </button>
                )}
              </div>
            </div>
            {error && (
              <div className="mb-5 border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
            {isDirty && detail?.session && (
              <p
                className="mb-5 border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900"
                role="status"
              >
                You have unsaved changes. Printing will show the saved session.
              </p>
            )}
            {message && (
              <div className="mb-5 border border-green-200 bg-green-50 px-5 py-3 text-sm text-green-700">
                {message}
              </div>
            )}
            {!batches.length && !loading ? (
              <div className="border border-slate-200 bg-white p-8 text-sm text-slate-500">
                No batches with attendance access are assigned to you.
              </div>
            ) : (
              <div className="space-y-6">
                <section className="border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="grid gap-4 md:grid-cols-[1fr_180px_140px] md:items-end">
                    <label className="text-sm font-medium text-slate-700">
                      Batch
                      <select
                        value={batchId}
                        onChange={(event) => chooseBatch(event.target.value)}
                        className="mt-1 w-full border border-slate-300 bg-white px-3 py-2.5 text-sm"
                      >
                        {batches.map((batch) => (
                          <option key={batch.id} value={batch.id}>
                            {batch.name} — {batch.programName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Session date
                      <input
                        type="date"
                        value={date}
                        max={today}
                        min={selectedBatch?.startDate}
                        onChange={(event) => chooseDate(event.target.value)}
                        className="mt-1 w-full border border-slate-300 px-3 py-2.5 text-sm"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Hours
                      <input
                        type="number"
                        min={ATTENDANCE_LIMITS.minSessionHours}
                        max={ATTENDANCE_LIMITS.maxSessionHours}
                        step={ATTENDANCE_LIMITS.sessionHoursStep}
                        value={hours}
                        disabled={!detail || detail.readOnly}
                        onChange={(event) =>
                          setHours(Number(event.target.value))
                        }
                        className="mt-1 w-full border border-slate-300 px-3 py-2.5 text-sm"
                      />
                    </label>
                  </div>
                  {detail && (
                    <p className="mt-3 text-xs text-slate-500">
                      {detail.scheduled
                        ? "Scheduled class day"
                        : "Extra session day"}{" "}
                      · Default hours come from the program schedule.
                    </p>
                  )}
                  {detail?.readOnly && (
                    <p className="mt-3 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      This batch is not ongoing. Saved attendance is read-only.
                    </p>
                  )}
                  {detail?.entries.length === 0 && (
                    <p className="mt-3 border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                      No enrolled trainees are on this roster for the selected
                      date.
                    </p>
                  )}
                  {entries.some((entry) => !entry.status) && (
                    <p
                      className="mt-3 text-sm text-red-700"
                      role="status"
                      aria-live="polite"
                    >
                      Select a status for:{" "}
                      {entries
                        .filter((entry) => !entry.status)
                        .map((entry) => entry.traineeName)
                        .join(", ")}
                    </p>
                  )}
                  <label className="mt-4 block max-w-2xl text-sm font-medium text-slate-700">
                    Topics covered (optional)
                    <textarea
                      value={topics}
                      disabled={!detail || detail.readOnly}
                      maxLength={ATTENDANCE_LIMITS.maxRemarkLength}
                      onChange={(event) => setTopics(event.target.value)}
                      className="mt-1 min-h-20 w-full border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-100"
                    />
                  </label>
                  <div className="mt-4 grid max-w-xl gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Export from
                      <input
                        type="date"
                        value={exportFrom}
                        onChange={(event) => setExportFrom(event.target.value)}
                        className="mt-1 block w-full border border-slate-300 px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800"
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Export to
                      <input
                        type="date"
                        value={exportTo}
                        onChange={(event) => setExportTo(event.target.value)}
                        className="mt-1 block w-full border border-slate-300 px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800"
                      />
                    </label>
                  </div>
                </section>
                {loading ? (
                  <p className="text-sm text-slate-500">
                    Loading attendance...
                  </p>
                ) : (
                  detail && (
                    <section className="border border-slate-200 bg-white shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                        <div>
                          <h2 className="text-lg font-bold text-slate-950">
                            {selectedBatch?.name}
                          </h2>
                          <p className="text-sm text-slate-500">
                            {selectedBatch?.programName} · {date}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={setAllPresent}
                          disabled={detail.readOnly || entries.length === 0}
                          className="border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-900"
                        >
                          Mark all present
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3 border-b border-slate-200 p-5 sm:grid-cols-4">
                        {ATTENDANCE_STATUSES.map((status) => (
                          <div key={status} className="bg-slate-50 p-3">
                            <p className="text-xs uppercase tracking-wider text-slate-500">
                              {status}
                            </p>
                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {counts[status]}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="hidden overflow-x-auto sm:block">
                        <table className="w-full min-w-[700px] text-left text-sm">
                          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-5 py-3">Trainee</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3">Remark</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {entries.map((entry) => (
                              <tr key={entry.enrollmentId}>
                                <td className="px-5 py-3 font-medium text-slate-800">
                                  {entry.traineeName}
                                  {entry.readOnly && (
                                    <span className="ml-2 text-xs text-slate-400">
                                      (read-only)
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3">
                                  <select
                                    disabled={entry.readOnly || detail.readOnly}
                                    value={entry.status ?? ""}
                                    aria-label={`Attendance status for ${entry.traineeName}`}
                                    onChange={(event) =>
                                      updateEntry(entry.enrollmentId, {
                                        status: event.target
                                          .value as AttendanceStatus,
                                      })
                                    }
                                    className="border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                                  >
                                    <option value="" disabled>
                                      Select status
                                    </option>
                                    {ATTENDANCE_STATUSES.map((status) => (
                                      <option key={status}>{status}</option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-5 py-3">
                                  <input
                                    disabled={entry.readOnly || detail.readOnly}
                                    value={entry.remark}
                                    aria-label={`Attendance remark for ${entry.traineeName}`}
                                    onChange={(event) =>
                                      updateEntry(entry.enrollmentId, {
                                        remark: event.target.value,
                                      })
                                    }
                                    maxLength={ATTENDANCE_LIMITS.maxRemarkLength}
                                    className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                                    placeholder="Optional"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="space-y-3 p-4 sm:hidden">
                        {entries.map((entry) => (
                          <article
                            key={entry.enrollmentId}
                            className="space-y-3 border border-slate-200 p-3"
                          >
                            <p className="font-medium text-slate-900">
                              {entry.traineeName}
                              {entry.readOnly && (
                                <span className="ml-2 text-xs text-slate-400">
                                  (read-only)
                                </span>
                              )}
                            </p>
                            <label className="block text-sm text-slate-700">
                              Attendance status
                              <select
                                disabled={entry.readOnly || detail.readOnly}
                                value={entry.status ?? ""}
                                onChange={(event) =>
                                  updateEntry(entry.enrollmentId, {
                                    status: event.target
                                      .value as AttendanceStatus,
                                  })
                                }
                                className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                              >
                                <option value="" disabled>
                                  Select status
                                </option>
                                {ATTENDANCE_STATUSES.map((status) => (
                                  <option key={status}>{status}</option>
                                ))}
                              </select>
                            </label>
                            <label className="block text-sm text-slate-700">
                              Remark (optional)
                              <input
                                disabled={entry.readOnly || detail.readOnly}
                                value={entry.remark}
                                maxLength={ATTENDANCE_LIMITS.maxRemarkLength}
                                onChange={(event) =>
                                  updateEntry(entry.enrollmentId, {
                                    remark: event.target.value,
                                  })
                                }
                                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                              />
                            </label>
                          </article>
                        ))}
                      </div>
                      {date < today && (
                        <div className="border-t border-slate-200 p-5">
                          <label className="text-sm font-medium text-slate-700">
                            Reason for changing a past session
                            <input
                              value={reason}
                              disabled={detail.readOnly}
                              minLength={ATTENDANCE_LIMITS.minCorrectionReasonLength}
                              maxLength={ATTENDANCE_LIMITS.maxCorrectionReasonLength}
                              onChange={(event) =>
                                setReason(event.target.value)
                              }
                              className="mt-1 w-full border border-slate-300 px-3 py-2.5 text-sm"
                              placeholder="Required for past dates"
                            />
                          </label>
                        </div>
                      )}
                      <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 p-5">
                        <div className="flex flex-wrap gap-2">
                          {detail.session && (
                            <>
                              <button
                                type="button"
                                onClick={() => void loadHistory()}
                                disabled={loadingHistory}
                                className="border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
                              >
                                {loadingHistory ? "Loading history..." : "View history"}
                              </button>
                              {!detail.readOnly &&
                                detail.entries.every((entry) => !entry.status) && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteEmptySession()}
                                    className="border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700"
                                  >
                                    Delete empty session
                                  </button>
                                )}
                            </>
                          )}
                          {isDirty && !detail.readOnly && (
                            <button
                              type="button"
                              onClick={discardChanges}
                              className="border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
                            >
                              Cancel changes
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void save()}
                          disabled={
                            saving ||
                            detail.readOnly ||
                            entries.length === 0 ||
                            entries.some((entry) => !entry.status)
                          }
                          className="border border-blue-900 bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {saving ? "Saving..." : "Save attendance"}
                        </button>
                      </div>
                    </section>
                  )
                )}
                <div className="grid gap-6 xl:grid-cols-2">
                  <section className="border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="mb-4 text-lg font-bold text-slate-950">
                      Session list
                    </h2>
                    {sessions.length ? (
                      <div className="space-y-2">
                        {sessions.map((session) => (
                          <button
                            type="button"
                            key={session.id}
                            onClick={() => chooseDate(session.date)}
                            className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 py-2 text-left text-sm hover:bg-slate-50"
                          >
                            <span>
                              {session.date}{" "}
                              {!session.scheduled && (
                                <span className="text-xs text-amber-700">
                                  extra
                                </span>
                              )}
                            </span>
                            <span className="text-slate-500">
                              {session.hours}h · P {session.counts.PRESENT} · A{" "}
                              {session.counts.ABSENT} · L {session.counts.LATE}{" "}
                              · E {session.counts.EXCUSED}
                            </span>
                            <span className="ml-3 text-xs text-slate-400">
                              Last updated by {session.updatedBy}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        No saved sessions yet.
                      </p>
                    )}
                    {missingDates.length > 0 && (
                      <div className="mt-4 border-t border-amber-200 pt-4">
                        <h3 className="text-sm font-semibold text-amber-900">
                          Scheduled days without a session
                        </h3>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {missingDates.map((missingDate) => (
                            <button
                              type="button"
                              key={missingDate}
                              disabled={detail?.readOnly}
                              onClick={() => chooseDate(missingDate)}
                              className="border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-900 disabled:opacity-50"
                            >
                              {missingDate}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                  <section className="border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="mb-4 text-lg font-bold text-slate-950">
                      Trainee summary
                    </h2>
                    {summary?.trainees.length ? (
                      <div className="space-y-3">
                        {summary.totalProgramHours === null && (
                          <p className="text-sm text-amber-800">
                            Program hours not set.
                          </p>
                        )}
                        {summary.trainees.map((trainee) => (
                          <div
                            key={trainee.enrollmentId}
                            className="border-b border-slate-100 pb-3"
                          >
                            <div className="flex justify-between gap-3 text-sm">
                              <span className="font-medium">
                                {trainee.traineeName}
                              </span>
                              <span>
                                {trainee.hoursCompleted.toFixed(2)}h{" "}
                                {trainee.percentage === null
                                  ? ""
                                  : `(${trainee.percentage.toFixed(1)}%)`}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              P {trainee.counts.PRESENT} · A{" "}
                              {trainee.counts.ABSENT} · L {trainee.counts.LATE}{" "}
                              · E {trainee.counts.EXCUSED}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        No trainee summary available.
                      </p>
                    )}
                  </section>
                </div>
              </div>
            )}
          </div>
          {history && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="attendance-history-title"
            >
              <section className="max-h-[85vh] w-full max-w-4xl overflow-auto bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2
                    id="attendance-history-title"
                    className="text-xl font-bold text-slate-950"
                  >
                    Change history · {date}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHistory(null)}
                    className="border border-slate-300 px-3 py-2 text-sm"
                  >
                    Close
                  </button>
                </div>
                {history.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No recorded changes for this session.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {history.map((event) => {
                      const changes = [
                        event.old_status !== event.new_status
                          ? `Status: ${event.old_status ?? "—"} → ${event.new_status ?? "—"}`
                          : null,
                        event.old_remarks !== event.new_remarks
                          ? `Remark: ${event.old_remarks ?? "—"} → ${event.new_remarks ?? "—"}`
                          : null,
                        event.old_hours !== event.new_hours
                          ? `Hours: ${event.old_hours ?? "—"} → ${event.new_hours ?? "—"}`
                          : null,
                        event.old_topics !== event.new_topics
                          ? `Topics: ${event.old_topics ?? "—"} → ${event.new_topics ?? "—"}`
                          : null,
                      ].filter(Boolean);
                      const trainee = detail?.entries.find(
                        (entry) => entry.enrollmentId === event.enrollment_id,
                      );
                      return (
                        <article
                          key={event.id}
                          className="border border-slate-200 p-3 text-sm"
                        >
                          <p className="font-semibold text-slate-900">
                            {event.event_type.replaceAll("_", " ")}
                            {trainee ? ` · ${trainee.traineeName}` : ""}
                          </p>
                          <p className="mt-1 text-slate-600">
                            {new Date(event.changed_at).toLocaleString(
                              "en-PH",
                              { timeZone: "Asia/Manila" },
                            )}{" "}
                            ·{" "}
                            {[
                              event.users.first_name,
                              event.users.middle_name,
                              event.users.last_name,
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          </p>
                          {changes.length > 0 && (
                            <p className="mt-1 break-words text-slate-700">
                              {changes.join(" · ")}
                            </p>
                          )}
                          {event.reason && (
                            <p className="mt-1 text-slate-600">
                              Reason: {event.reason}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
      <Footer />
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "../../../../components/layout/Header";
import Sidebar from "../../../../components/layout/Sidebar";
import Footer from "../../../../components/layout/Footer";
import {
  trainerRecordsApi,
  type TrainerRecordProgram,
  type TrainerRosterResponse,
} from "../../../../api/users/trainer-records.api";

const ENROLLMENT_STATUSES = [
  "PENDING",
  "ENROLLED",
  "WITHDRAWN",
  "COMPLETED",
  "DROPPED",
] as const;

function formatDate(value: string | null) {
  if (!value) return "Not set";

  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function formatHours(value: number | null) {
  return value === null ? "—" : `${value} hrs`;
}

function statusClass(status: string) {
  switch (status) {
    case "ONGOING":
    case "ENROLLED":
      return "bg-green-100 text-green-700";
    case "OPEN":
    case "PENDING":
      return "bg-blue-100 text-blue-700";
    case "COMPLETED":
    case "CLOSED":
      return "bg-slate-100 text-slate-700";
    case "WITHDRAWN":
    case "DROPPED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function savePdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function TrainerRecordsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [programs, setPrograms] = useState<TrainerRecordProgram[]>([]);
  const [roster, setRoster] = useState<TrainerRosterResponse | null>(null);

  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [error, setError] = useState("");
  const [retryLoad, setRetryLoad] = useState<(() => void) | null>(null);
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [retryExport, setRetryExport] = useState<(() => Promise<void>) | null>(null);

  const [includeInactive, setIncludeInactive] = useState(false);
  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") ?? "",
  );
  useEffect(() => {
    setSearchInput(searchParams.get("search") ?? "");
  }, [searchParams]);

  const selectedBatchId = searchParams.get("batch") ?? "";
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const selectedBatch = useMemo(
    () =>
      programs
        .flatMap((program) =>
          program.batches.map((batch) => ({
            ...batch,
            programId: program.programId,
            programName: program.programName,
            programCode: program.programCode,
          })),
        )
        .find((batch) => batch.batchId === selectedBatchId),
    [programs, selectedBatchId],
  );

  const getEligibleCount = (item: {
    eligibleTraineeCount: number;
    inactiveTraineeCount: number;
  }) =>
    item.eligibleTraineeCount +
    (includeInactive ? item.inactiveTraineeCount : 0);

  const canExportBatch =
    selectedBatch !== undefined &&
    getEligibleCount(selectedBatch) > 0;

  const canExportProgram = (program: TrainerRecordProgram) =>
    getEligibleCount(program) > 0;

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);

      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      });

      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const loadPrograms = useCallback(async () => {
    setLoadingPrograms(true);
    setError("");
    setRetryLoad(null);

    try {
      const result = await trainerRecordsApi.getPrograms();
      setPrograms(result);

      const currentBatch = searchParams.get("batch");
      const allBatches = result.flatMap((program) => program.batches);

      if (
        !currentBatch ||
        !allBatches.some((batch) => batch.batchId === currentBatch)
      ) {
        if (allBatches.length > 0) {
          setSearchParams(
            (current) => {
              const next = new URLSearchParams(current);
              next.set("batch", allBatches[0].batchId);
              return next;
            },
            { replace: true },
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your assigned programs.",
      );
      setRetryLoad(() => () => void loadPrograms());
    } finally {
      setLoadingPrograms(false);
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  const loadRoster = useCallback(async (signal?: AbortSignal) => {
    if (!selectedBatchId) {
      setRoster(null);
      setLoadingRoster(false);
      return;
    }

    setLoadingRoster(true);
    setError("");
    setRetryLoad(null);

    try {
      const result = await trainerRecordsApi.getBatchRoster(
        selectedBatchId,
        {
          page,
          search,
          status: status || undefined,
        },
        signal,
      );

      if (!signal?.aborted) {
        setRoster(result);
      }
    } catch (err) {
      if (signal?.aborted) return;

      setRoster(null);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the trainee roster.",
      );
      setRetryLoad(() => () => void loadRoster());
    } finally {
      if (!signal?.aborted) {
        setLoadingRoster(false);
      }
    }
  }, [selectedBatchId, page, search, status]);

  useEffect(() => {
    const controller = new AbortController();

    void loadRoster(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadRoster]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== search) {
        updateParams({
          search: searchInput.trim() || null,
          page: null,
        });
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchInput, search, updateParams]);

  const selectBatch = (batchId: string) => {
    setSearchInput("");
    updateParams({
      batch: batchId,
      search: null,
      status: null,
      page: null,
    });
    setRoster(null);
  };

  const handleBatchExport = async () => {
    if (!selectedBatch) return;

    setExporting(true);
    setExportError("");
    setRetryExport(null);

    try {
      const blob = await trainerRecordsApi.downloadBatchRoster(
        selectedBatch.batchId,
        includeInactive,
      );

      savePdf(
        blob,
        `mcctest-${selectedBatch.batchName}-roster.pdf`,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Unable to export batch roster.",
      );
      setRetryExport(() => handleBatchExport);
    } finally {
      setExporting(false);
    }
  };

  const handleProgramExport = async (program: TrainerRecordProgram) => {
    setExporting(true);
    setExportError("");
    setRetryExport(null);

    try {
      const blob = await trainerRecordsApi.downloadProgramRoster(
        program.programId,
        includeInactive,
      );

      savePdf(
        blob,
        `mcctest-${program.programCode}-all-batches-roster.pdf`,
      );
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Unable to export program roster.",
      );
      setRetryExport(() => () => handleProgramExport(program));
    } finally {
      setExporting(false);
    }
  };

  const changePage = (nextPage: number) => {
    updateParams({ page: String(nextPage) });
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Header />

      <div className="relative flex min-h-0 flex-1">
        <Sidebar variant="trainer" />

        <main className="min-w-0 flex-1 bg-slate-50">
          <div className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
            <div className="mb-8 border-b border-slate-200 pb-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-800">
                Trainer Portal
              </p>
              <h1 className="mt-2 text-3xl font-bold text-slate-950">
                Trainee Records
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                View trainee records from your assigned programs and batches.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
                <span>{error}</span>

                {retryLoad && (
                  <button
                    type="button"
                    onClick={retryLoad}
                    disabled={loadingPrograms || loadingRoster}
                    className="border border-red-300 px-3 py-1.5 font-semibold hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Retry Loading
                  </button>
                )}
              </div>
            )}

            {exportError && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
                <span>{exportError}</span>

                {retryExport && (
                  <button
                    type="button"
                    onClick={() => void retryExport()}
                    disabled={exporting}
                    className="border border-red-300 px-3 py-1.5 font-semibold hover:bg-red-100 disabled:opacity-50"
                  >
                    Retry Export
                  </button>
                )}
              </div>
            )}

            <div className="space-y-6">
              <section className="border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      Assigned Programs
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Select a batch to view its trainee roster.
                    </p>
                  </div>

                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={includeInactive}
                      onChange={(event) =>
                        setIncludeInactive(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    Include withdrawn and dropped in PDF exports
                  </label>
                </div>

                {loadingPrograms ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Loading assigned programs...
                  </p>
                ) : programs.length === 0 ? (
                  <div className="border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                    No assigned programs or batches were found.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {programs.map((program) => (
                      <div
                        key={program.programId}
                        className="border border-slate-200"
                      >
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
                          <div>
                            <h3 className="font-bold text-slate-900">
                              {program.programName}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              Program Code: {program.programCode} ·{" "}
                              {program.batches.length}{" "}
                              {program.batches.length === 1 ? "batch" : "batches"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleProgramExport(program)}
                            disabled={exporting || !canExportProgram(program)}
                            className="border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Export Program PDF
                          </button>
                        </div>

                        {program.batches.length > 0 ? (
                          <div className="divide-y divide-slate-100">
                            {program.batches.map((batch) => {
                              const isSelected =
                                batch.batchId === selectedBatchId;

                              return (
                                <div
                                  key={batch.batchId}
                                  className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                                    isSelected ? "bg-blue-50" : "bg-white"
                                  }`}
                                >
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-medium text-slate-900">
                                        {batch.batchName}
                                      </span>
                                      <span
                                        className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(
                                          batch.status,
                                        )}`}
                                      >
                                        {batch.status}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {formatDate(batch.startDate)} to{" "}
                                      {formatDate(batch.endDate)}
                                    </p>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => selectBatch(batch.batchId)}
                                    className={`px-4 py-2 text-sm font-semibold transition ${
                                      isSelected
                                        ? "bg-blue-800 text-white"
                                        : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                                    }`}
                                  >
                                    {isSelected ? "Selected" : "View Roster"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="p-4 text-sm text-slate-500">
                            No batches available for this program.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-bold text-slate-950">
                      Trainee Roster
                    </h2>
                    {selectedBatch && (
                      <p className="mt-1 text-sm text-slate-500">
                        {selectedBatch.programName} · {selectedBatch.batchName}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleBatchExport()}
                    disabled={!canExportBatch || exporting}
                    className="bg-blue-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {exporting ? "Preparing PDF..." : "Export Batch PDF"}
                  </button>
                </div>

                {!selectedBatchId ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Select a batch above to view its trainee roster.
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 border-b border-slate-200 p-5 md:grid-cols-[1fr_220px]">
                      <label className="text-sm font-medium text-slate-700">
                        Search trainee
                        <input
                          type="search"
                          value={searchInput}
                          onChange={(event) =>
                            setSearchInput(event.target.value)
                          }
                          placeholder="Search name or system ID"
                          className="mt-2 w-full border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                        />
                      </label>

                      <label className="text-sm font-medium text-slate-700">
                        Enrollment Status
                        <select
                          value={status}
                          onChange={(event) =>
                            updateParams({
                              status: event.target.value || null,
                              page: null,
                            })
                          }
                          className="mt-2 w-full border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                        >
                          <option value="">All statuses</option>
                          {ENROLLMENT_STATUSES.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {loadingRoster ? (
                      <p className="p-10 text-center text-sm text-slate-500">
                        Loading trainee records...
                      </p>
                    ) : roster && roster.data.length > 0 ? (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                              <tr>
                                <th className="px-5 py-3">#</th>
                                <th className="px-5 py-3">Trainee Name</th>
                                <th className="px-5 py-3">System ID</th>
                                <th className="px-5 py-3">Enrollment Status</th>
                                <th className="px-5 py-3">Contact Number</th>
                                <th className="px-5 py-3">Hours Completed</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {roster.data.map((trainee) => (
                                <tr
                                  key={trainee.enrollmentId}
                                  className="hover:bg-slate-50"
                                >
                                  <td className="px-5 py-4 text-slate-500">
                                    {trainee.rowNumber}
                                  </td>
                                  <td className="px-5 py-4 font-medium text-slate-900">
                                    <Link
                                      to={`/trainer/trainees/${trainee.traineeId}`}
                                      className="text-blue-600 hover:text-blue-800 hover:underline"
                                    >
                                      {trainee.name || "Not available"}
                                    </Link>
                                  </td>
                                  <td className="px-5 py-4 text-slate-600">
                                    {trainee.systemId || "Not available"}
                                  </td>
                                  <td className="px-5 py-4">
                                    <span
                                      className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(
                                        trainee.enrollmentStatus,
                                      )}`}
                                    >
                                      {trainee.enrollmentStatus}
                                    </span>
                                  </td>
                                  <td className="px-5 py-4 text-slate-600">
                                    {trainee.contactNumber || "Not available"}
                                  </td>
                                  <td className="px-5 py-4 text-slate-600">
                                    {formatHours(trainee.hoursCompleted)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex flex-col justify-between gap-3 border-t border-slate-200 p-5 sm:flex-row sm:items-center">
                          <p className="text-sm text-slate-500">
                            Showing{" "}
                            {roster.total === 0
                              ? 0
                              : (roster.page - 1) * roster.limit + 1}
                            {" to "}
                            {Math.min(
                              roster.page * roster.limit,
                              roster.total,
                            )}{" "}
                            of {roster.total} trainees
                          </p>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changePage(page - 1)}
                              disabled={page <= 1}
                              className="border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Previous
                            </button>
                            <span className="px-2 text-sm text-slate-600">
                              Page {roster.page} of {roster.totalPages}
                            </span>
                            <button
                              type="button"
                              onClick={() => changePage(page + 1)}
                              disabled={page >= roster.totalPages}
                              className="border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="p-10 text-center text-sm text-slate-500">
                        {search || status
                          ? "No trainees match your search or selected status."
                          : "No trainees found in this batch."}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}

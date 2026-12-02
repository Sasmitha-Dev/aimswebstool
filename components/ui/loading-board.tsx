export function LoadingBoard({
  title = "Loading portal data...",
}: {
  title?: string;
}) {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-72 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-[#E2E8F0] bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-7 w-16 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
          <span className="text-xs font-medium text-[#475569]">{title}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

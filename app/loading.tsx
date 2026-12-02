export default function GlobalLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-8 py-6 shadow-sm">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
        <p className="text-xs font-medium text-[#475569]">Loading AIMS...</p>
      </div>
    </div>
  );
}

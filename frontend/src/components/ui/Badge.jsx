// Status pill badges used across dashboard cards and tables
export default function Badge({ children, variant = "info", className = "" }) {
  const variants = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    review: "bg-sky-50 text-sky-700 border-sky-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
    teal: "bg-teal-50 text-brand-teal border-teal-200",
    info: "bg-slate-100 text-slate-700 border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
        variants[variant] || variants.info
      } ${className}`}
    >
      {children}
    </span>
  );
}

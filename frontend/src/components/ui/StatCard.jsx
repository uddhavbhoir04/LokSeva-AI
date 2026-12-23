// KPI / Summary card for the dashboard overview
export default function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "teal",
}) {
  const tones = {
    teal: "bg-teal-50 text-brand-teal ring-teal-100",
    saffron: "bg-amber-50 text-brand-saffron-dark ring-amber-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    sky: "bg-sky-50 text-sky-700 ring-sky-100",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${
              tones[tone] || tones.teal
            }`}
          >
            <Icon className="h-6 w-6" />
          </div>
        )}
      </div>
      {note && <p className="mt-3 text-xs font-medium text-slate-500">{note}</p>}
    </div>
  );
}

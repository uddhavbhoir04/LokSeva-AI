// Reusable Button with large, field-worker-friendly touch targets
export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  fullWidth = false,
  type = "button",
  ...props
}) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60";

  const variants = {
    primary:
      "bg-brand-teal text-white shadow-sm hover:bg-brand-teal-dark active:scale-[0.99]",
    saffron:
      "bg-brand-saffron text-slate-950 shadow-sm hover:bg-brand-saffron-dark hover:text-white active:scale-[0.99]",
    secondary:
      "bg-teal-50 text-brand-teal border border-teal-200 hover:bg-teal-100",
    outline:
      "bg-white text-slate-700 border border-slate-200 hover:border-teal-300 hover:bg-teal-50/50 hover:text-brand-teal",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  };

  const sizes = {
    sm: "min-h-[40px] px-3.5 py-2 text-sm",
    md: "min-h-[46px] px-5 py-2.5 text-sm sm:text-base",
    lg: "min-h-[52px] px-6 py-3 text-base",
  };

  return (
    <button
      type={type}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${
        sizes[size] || sizes.md
      } ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function PageFallback() {
  return (
    <div className="shell py-20">
      <div className="h-8 w-48 rounded-full bg-surface" />
      <div className="mt-6 h-4 w-full max-w-xl rounded-full bg-surface" />
      <div className="mt-10 h-[420px] rounded-[16px] border border-line bg-surface/60" />
    </div>
  );
}

export function InvalidNote({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="meta mb-6" role="status">
      Some settings in this link were reset because they do not match the dataset.
    </p>
  );
}

export function Surface({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[16px] border border-line bg-white p-6 shadow-[var(--shadow-card)] md:p-8 ${className}`}>{children}</div>;
}

export function fieldClass(extra = "") {
  return `h-11 rounded-[12px] border border-input bg-white px-3 text-sm text-body outline-none focus:border-primary ${extra}`;
}

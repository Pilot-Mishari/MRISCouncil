export default function ButtonSpinner({ label = "Loading…" }: { label?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin align-[-3px]"
      />
      <span className="sr-only">{label}</span>
    </>
  );
}

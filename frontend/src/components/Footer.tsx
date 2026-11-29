export function Footer() {
  return (
    <footer className="border-t border-vaca-elevated bg-vaca-surface/50">
      <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-vaca-subtle sm:flex-row sm:px-6">
        <div className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-vaca-orange" />
            <span className="h-2 w-2 rounded-full bg-vaca-green" />
            <span className="h-2 w-2 rounded-full bg-vaca-blue" />
          </span>
          <span className="font-semibold tracking-tight text-vaca-muted">vaca</span>
          <span aria-hidden="true">·</span>
          <span>Dark Editorial Book Catalog</span>
        </div>

        <p className="text-[11px] text-vaca-subtle">
          Book metadata powered by Google Books API.
        </p>
      </div>
    </footer>
  );
}

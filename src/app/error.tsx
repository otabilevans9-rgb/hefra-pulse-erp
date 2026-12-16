"use client";
// Friendly page instead of the blank "Application error" screen.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="max-w-xl mx-auto px-4 py-16">
      <img src="/hefra-logo.png" alt="HeFRA" className="h-12 w-auto mb-6" />
      <h1 className="text-2xl mb-2">Something went wrong</h1>
      <p className="text-muted mb-4">The system could not load this page. If the site was just deployed, the database may not be connected yet.</p>
      <p className="mb-6">Administrators: open <a href="/api/health">/api/health</a> to see what needs fixing.</p>
      <div className="flex gap-2"><button className="btn btn-primary" onClick={reset}>Try again</button><a className="btn" href="/">Home</a></div>
      {error.digest && <p className="text-xs text-muted mt-6">Reference: {error.digest}</p>}
    </main>
  );
}

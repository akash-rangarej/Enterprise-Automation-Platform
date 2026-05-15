import { Link } from "react-router-dom";

export function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100">
      <div className="rounded-lg bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-zinc-950">Access denied</h1>
        <p className="mt-2 text-sm text-zinc-600">Your role cannot open this page.</p>
        <Link className="mt-4 inline-block text-sm font-medium text-zinc-950" to="/dashboard">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}

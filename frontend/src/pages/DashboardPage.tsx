import { LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <main className="min-h-screen bg-zinc-100">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold text-zinc-950">Automation Dashboard</h1>
            <p className="text-sm text-zinc-600">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sm"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-4 px-6 py-8 md:grid-cols-3">
        <article className="rounded-lg bg-white p-5 shadow-sm">
          <ShieldCheck className="text-emerald-600" />
          <h2 className="mt-4 font-semibold text-zinc-950">Roles</h2>
          <p className="mt-2 text-sm text-zinc-600">{user?.roles.join(", ")}</p>
        </article>
        <article className="rounded-lg bg-white p-5 shadow-sm md:col-span-2">
          <h2 className="font-semibold text-zinc-950">Permissions</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {user?.permissions.map((permission) => (
              <span key={permission} className="rounded-md bg-zinc-100 px-2 py-1 text-xs">
                {permission}
              </span>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}

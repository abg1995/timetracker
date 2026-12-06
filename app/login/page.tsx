import { login, signup } from "./actions";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/");

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8 text-slate-900">
      <form className="w-full max-w-sm space-y-4 rounded-xl bg-white p-5 shadow-lg sm:p-8">
        <h1 className="text-2xl font-bold text-center mb-6">⏱️ Time Tracker</h1>
        <div>
          <label htmlFor="email" className="block text-sm mb-1">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full rounded border border-slate-400 bg-white p-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm mb-1">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            className="w-full rounded border border-slate-400 bg-white p-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          />
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <button
            formAction={login}
            className="flex-1 rounded bg-blue-700 px-3 py-2 text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Entrar
          </button>
          <button
            formAction={signup}
            className="flex-1 rounded bg-slate-200 px-3 py-2 text-slate-900 hover:bg-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Registrarse
          </button>
        </div>
      </form>
    </div>
  );
}

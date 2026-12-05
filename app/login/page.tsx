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
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form className="bg-card p-8 rounded-xl shadow-lg w-96 space-y-4">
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
            className="w-full p-2 border rounded"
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
            className="w-full p-2 border rounded"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            formAction={login}
            className="flex-1 bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
          >
            Entrar
          </button>
          <button
            formAction={signup}
            className="flex-1 bg-gray-200 p-2 rounded hover:bg-gray-300"
          >
            Registrarse
          </button>
        </div>
      </form>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpenCheck,
  Brain,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  Timer,
  TrendingUp,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useTheme } from "@/context/ThemeContext";
import { AppCredits } from "@/components/common/AppCredits";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) {
      setError(
        "Variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY não configuradas no .env.local."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const supabase = createClient();

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          throw signInError;
        }

        router.push("/dashboard");
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (signUpError) {
          throw signUpError;
        }

        if (data.session) {
          router.push("/dashboard");
          router.refresh();
        } else {
          setSuccessMsg(
            "Conta criada! Verifique sua caixa de entrada (e spam) para confirmar o e-mail e liberar o acesso sincronizado."
          );
          setMode("login");
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível autenticar. Tente novamente.";
      if (msg.includes("Invalid login credentials")) {
        setError("E-mail ou senha incorretos.");
      } else if (msg.includes("Email not confirmed")) {
        setError(
          "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada."
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      {/* Botão Flutuante Modo Claro / Escuro */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed top-4 right-4 z-30 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm hover:shadow inline-flex items-center gap-2 transition cursor-pointer"
      >
        {theme === "dark" ? (
          <>
            <Sun className="w-4 h-4 text-amber-400" />
            <span>Modo Claro</span>
          </>
        ) : (
          <>
            <Moon className="w-4 h-4 text-indigo-600" />
            <span>Modo Escuro</span>
          </>
        )}
      </button>

      {/* Coluna Esquerda - Apresentação */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-slate-100 dark:from-indigo-950/80 dark:via-slate-900 dark:to-[#090d16] border-r border-slate-200 dark:border-slate-800/80 p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-indigo-600 dark:bg-indigo-600/20 border border-indigo-600 dark:border-indigo-500/40 flex items-center justify-center text-white dark:text-indigo-400 font-bold text-xl shadow-md shadow-indigo-600/20">
            B
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Bizu Tracker
            </span>
            <p className="text-xs text-indigo-600 dark:text-indigo-300/80 font-medium">
              Alta Performance em Concursos
            </p>
          </div>
        </div>

        <div className="space-y-8 max-w-lg">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Sincronizado na Nuvem • PC &
              Celular
            </span>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Estude onde estão os{" "}
              <span className="text-indigo-600 dark:text-indigo-400">
                pontos da sua aprovação.
              </span>
            </h1>
            <p className="mt-4 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
              Do edital verticalizado à revisão ativa: transforme horas líquidas
              e questões erradas em acertos seguros no dia da prova.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 shadow-sm dark:shadow-none">
              <BookOpenCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-2" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Edital & Ciclo Inteligente
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Distribuição automática por peso, questões na prova e sua taxa
                de acerto.
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 shadow-sm dark:shadow-none">
              <Brain className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Bizuário + Flashcards
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Engenharia reversa de erros da banca convertida em revisão
                espaçada SM-2.
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 shadow-sm dark:shadow-none">
              <Timer className="w-5 h-5 text-amber-600 dark:text-amber-400 mb-2" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Cronômetro Líquido
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Modo livre ou Pomodoro persistente que alimenta o edital
                automaticamente.
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 shadow-sm dark:shadow-none">
              <TrendingUp className="w-5 h-5 text-sky-600 dark:text-sky-400 mb-2" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Matriz de Prioridade
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Descubra na hora quais matérias pesadas precisam de resgate
                urgente.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          PWA instalável no Desktop, Android e iOS • Dados protegidos com RLS no
          Supabase.
        </p>
      </div>

      {/* Coluna Direita - Formulário */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow">
              B
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 dark:text-white">
                Bizu Tracker
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estudo Estratégico para Concursos
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xl dark:shadow-2xl">
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-950 p-1 border border-slate-200 dark:border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
                  mode === "login"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
                  mode === "signup"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Criar Conta
              </button>
            </div>

            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {mode === "login"
                  ? "Bem-vindo de volta, futuro aprovado"
                  : "Crie sua conta gratuita"}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {mode === "login"
                  ? "Acesse seu painel sincronizado no PC e no celular."
                  : "Seus ciclos, editais e flashcards sincronizados na nuvem."}
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3.5 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3.5 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Senha (mínimo 6 caracteres)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === "login" ? "Acessar Bizu Tracker" : "Criar Minha Conta"}
              </button>
            </form>
          </div>
          <AppCredits />
        </div>
      </div>
    </div>
  );
}

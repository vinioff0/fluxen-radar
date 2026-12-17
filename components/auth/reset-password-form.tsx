"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

const fieldClass =
  "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)] focus-visible:outline-none";

function explain(message: string) {
  const m = message.toLowerCase();
  if (m.includes("session") || m.includes("jwt") || m.includes("not authenticated"))
    return "O link expirou. Peça um novo link para criar a senha.";
  if (m.includes("same") || m.includes("different from the old"))
    return "A nova senha precisa ser diferente da anterior.";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "Use uma senha mais forte, com pelo menos 8 caracteres.";
  if (m.includes("failed to fetch")) return "Sem conexão com o servidor de login. Confira sua internet.";
  return "Não foi possível salvar a senha agora. Tente de novo.";
}

/**
 * Chega aqui pelo link de "Esqueci minha senha": o /auth/callback já abriu a sessão,
 * então basta gravar a senha nova na conta.
 */
export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!supabaseConfigured) return setError("Login não configurado: faltam as variáveis do Supabase no .env.local.");
    if (password.length < 8) return setError("Use uma senha com pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As duas senhas não são iguais. Digite de novo.");

    setBusy(true);
    try {
      const auth = supabase().auth;
      const { data } = await auth.getUser();
      if (!data.user) {
        setExpired(true);
        return setError("O link expirou. Peça um novo link para criar a senha.");
      }
      const { error } = await auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
    } catch (err) {
      const message = explain(err instanceof Error ? err.message : String(err));
      setExpired(message.startsWith("O link expirou"));
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="pop w-full max-w-[400px]" role="status">
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Senha atualizada</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          Pronto. Da próxima vez, entre com o e-mail e a senha nova.
        </p>
        <Link
          href="/radar"
          className="mt-7 inline-flex h-12 items-center justify-center rounded-xl bg-blue px-6 text-[15px] font-semibold text-white transition-colors hover:bg-blue-strong"
        >
          Ir para o Radar
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[400px]">
      <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Criar uma nova senha</h1>
      <p className="mt-2 text-[14.5px] text-muted">Escolha uma senha com pelo menos 8 caracteres.</p>

      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="nova-senha" className="mb-1.5 block text-[13px] font-medium text-ink-soft">
            Nova senha
          </label>
          <input
            id="nova-senha"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="confirmar-senha" className="mb-1.5 block text-[13px] font-medium text-ink-soft">
            Repita a nova senha
          </label>
          <input
            id="confirmar-senha"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={fieldClass}
          />
        </div>

        {error && (
          <p role="alert" className="pop rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-danger">
            {error}{" "}
            {expired && (
              <Link href="/entrar?modo=recuperar" className="font-medium underline underline-offset-2">
                Pedir novo link
              </Link>
            )}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !password || !confirm}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-blue text-[15px] font-semibold text-white transition-[background-color,opacity] hover:bg-blue-strong disabled:cursor-not-allowed disabled:opacity-55"
        >
          {busy ? "Salvando…" : "Salvar nova senha"}
        </button>
      </form>
    </div>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { cx } from "@/components/radar/ui";

type Mode = "entrar" | "criar" | "recuperar";

/*
 * Entrar com Google: configuração (uma vez)
 * 1. Google Cloud Console → APIs e serviços → Credenciais → Criar ID do cliente OAuth (Aplicativo da Web).
 *    Em "URIs de redirecionamento autorizados", coloque a URL de callback que o Supabase mostra em
 *    Authentication → Sign In / Providers → Google (https://<projeto>.supabase.co/auth/v1/callback).
 * 2. No Supabase, ligue o provedor Google e cole o Client ID e o Client Secret.
 * 3. Supabase → Authentication → URL Configuration: em "Redirect URLs", adicione
 *    http://localhost:3000/auth/callback e https://<seu-dominio>/auth/callback.
 *    O mesmo vale para o link de "Esqueci minha senha".
 */

/** Mensagens do Supabase Auth → português, dizendo o que fazer. */
function explain(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Já existe uma conta com este e-mail. Use “Entrar”.";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "Use uma senha mais forte, com pelo menos 8 caracteres.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Confira o e-mail digitado.";
  if (m.includes("provider is not enabled") || m.includes("unsupported provider"))
    return "Entrar com Google ainda não está ativado. Use e-mail e senha.";
  if (m.includes("failed to fetch")) return "Sem conexão com o servidor de login. Confira sua internet.";
  return "Não foi possível concluir agora. Tente de novo.";
}

/** Só caminhos internos, para o parâmetro "depois" não redirecionar para outro site. */
function safePath(p: string | null) {
  return p && p.startsWith("/") && !p.startsWith("//") ? p : "/radar";
}

const fieldClass =
  "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink shadow-[0_1px_2px_rgba(10,16,34,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)] focus-visible:outline-none";

export function AuthForm() {
  const params = useSearchParams();
  const initialMode = params.get("modo");
  const [mode, setMode] = useState<Mode>(
    initialMode === "criar" ? "criar" : initialMode === "recuperar" ? "recuperar" : "entrar",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("erro") === "link"
      ? "O link expirou ou já foi usado. Entre com e-mail e senha ou peça um novo link."
      : params.get("erro") === "google"
        ? "Não foi possível entrar com Google. Tente de novo ou use e-mail e senha."
        : null,
  );
  const [sent, setSent] = useState<{ to: string; kind: "confirmar" | "senha" } | null>(null);
  const after = safePath(params.get("depois"));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!supabaseConfigured) return setError("Login não configurado: faltam as variáveis do Supabase no .env.local.");
    if (mode === "recuperar") return recover();
    if (mode === "criar" && password.length < 8) return setError("Use uma senha com pelo menos 8 caracteres.");

    setBusy(true);
    try {
      const auth = supabase().auth;
      if (mode === "entrar") {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        window.location.assign(after);
        return;
      }
      const { data, error } = await auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?depois=${encodeURIComponent(after)}` },
      });
      if (error) throw error;
      // Com confirmação de e-mail ligada, o Supabase não devolve sessão: falta clicar no link.
      if (data.session) window.location.assign(after);
      else setSent({ to: email.trim(), kind: "confirmar" });
    } catch (err) {
      setError(explain(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    setBusy(true);
    try {
      const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?depois=${encodeURIComponent("/redefinir-senha")}`,
      });
      if (error) throw error;
      setSent({ to: email.trim(), kind: "senha" });
    } catch (err) {
      setError(explain(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError(null);
    if (!supabaseConfigured) return setError("Login não configurado: faltam as variáveis do Supabase no .env.local.");
    setBusy(true);
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?depois=${encodeURIComponent(after)}` },
    });
    // Sem erro, o navegador já está indo para o Google.
    if (error) {
      setError(explain(error.message));
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  if (sent) {
    return (
      <div className="pop w-full max-w-[400px]" role="status">
        <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Confira seu e-mail</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          {sent.kind === "confirmar" ? "Enviamos um link de confirmação para " : "Se houver uma conta com "}
          <span className="font-medium text-ink">{sent.to}</span>
          {sent.kind === "confirmar"
            ? ". Abra o link neste computador para entrar no Radar."
            : ", enviamos um link para criar uma nova senha. Abra o link neste computador."}
        </p>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">Não chegou em alguns minutos? Veja a caixa de spam.</p>
        <button
          type="button"
          onClick={() => {
            setSent(null);
            switchMode("entrar");
          }}
          className="mt-7 rounded text-[14px] font-medium text-blue-ink hover:underline"
        >
          Voltar para entrar
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[400px]">
      <h2 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">
        {mode === "entrar" ? "Entrar no Radar" : mode === "criar" ? "Criar sua conta" : "Criar uma nova senha"}
      </h2>
      <p className="mt-2 text-[14.5px] text-muted">
        {mode === "entrar"
          ? "Use o e-mail e a senha da sua conta."
          : mode === "criar"
            ? "Leva menos de um minuto. Você confirma pelo e-mail."
            : "Informe o e-mail da conta. Enviamos um link para você criar uma senha nova."}
      </p>

      {mode === "recuperar" ? null : (
      <>
      <div role="tablist" aria-label="Entrar ou criar conta" className="relative mt-7 grid grid-cols-2 rounded-xl bg-line/50 p-1">
        <span
          aria-hidden="true"
          className={cx(
            "absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-surface shadow-[0_1px_3px_rgba(10,16,34,0.14)] transition-transform duration-300 ease-[var(--ease-out-expo)]",
            mode === "criar" && "translate-x-full",
          )}
        />
        {(
          [
            ["entrar", "Entrar"],
            ["criar", "Criar conta"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => switchMode(value)}
            className={cx(
              "relative h-9 rounded-lg text-[14px] font-medium transition-colors",
              mode === value ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={google}
        disabled={busy}
        className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line-strong bg-surface text-[15px] font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-55"
      >
        <GoogleMark />
        {mode === "criar" ? "Criar conta com Google" : "Entrar com Google"}
      </button>
      <p aria-hidden="true" className="mt-6 flex items-center gap-3 text-[12.5px] text-muted">
        <span className="h-px flex-1 bg-line" />
        ou com e-mail
        <span className="h-px flex-1 bg-line" />
      </p>
      </>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink-soft">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@empresa.com.br"
            className={fieldClass}
          />
        </div>
        {mode !== "recuperar" && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor="senha" className="block text-[13px] font-medium text-ink-soft">
            Senha
          </label>
          {mode === "entrar" && (
            <button
              type="button"
              onClick={() => switchMode("recuperar")}
              className="rounded text-[13px] font-medium text-blue-ink hover:underline"
            >
              Esqueci minha senha
            </button>
          )}
          </div>
          <input
            id="senha"
            type="password"
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            required
            minLength={mode === "criar" ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "criar" ? "Pelo menos 8 caracteres" : "Sua senha"}
            className={fieldClass}
          />
        </div>
        )}

        {error && (
          <p role="alert" className="pop rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !email || (mode !== "recuperar" && !password)}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-blue text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] transition-[background-color,transform,opacity] hover:bg-blue-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
        >
          {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Enviar link"}
        </button>
        {mode === "recuperar" && (
          <button
            type="button"
            onClick={() => switchMode("entrar")}
            className="w-full rounded py-1 text-center text-[14px] font-medium text-blue-ink hover:underline"
          >
            Voltar para entrar
          </button>
        )}
      </form>
    </div>
  );
}

/** Marca do Google (cores oficiais do "G"). */
function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

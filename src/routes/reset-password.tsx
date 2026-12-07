import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/auth-client";
import { finishPasswordRecovery } from "@/lib/recovery.functions";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { accessTokenHasRecoveryMethod, parseRecoveryCallback } from "@/lib/auth-rules";
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset password — SHILLINGITRACK" }, { name: "description", content: "Recover your SHILLINGITRACK account securely." },
    { property: "og:title", content: "Reset password — SHILLINGITRACK" }, { property: "og:description", content: "Recover your SHILLINGITRACK account securely." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: ResetPassword,
});
function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [checkingLink, setCheckingLink] = useState(true);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const finish = useServerFn(finishPasswordRecovery);
  useEffect(() => {
    let active = true;
    const callback = parseRecoveryCallback(window.location.search, window.location.hash);
    const cleanCallbackUrl = () => {
      const clean = new URL(window.location.href);
      clean.searchParams.delete("token_hash");
      clean.searchParams.delete("type");
      clean.searchParams.delete("code");
      clean.hash = "";
      window.history.replaceState(window.history.state, "", clean.toString());
    };
    const acceptRecoverySession = (session: Session | null) => {
      if (!active) return false;
      if (!session || !accessTokenHasRecoveryMethod(session.access_token)) {
        setError("This reset link is invalid or expired. Request a new one.");
        return false;
      }
      setError("");
      setReady(true);
      cleanCallbackUrl();
      return true;
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) acceptRecoverySession(session);
    });
    const checkLink = async () => {
      if (!callback) return;
      if (callback.kind === "error") {
        if (active) setError("This reset link is invalid or expired. Request a new one.");
        return;
      }
      if (callback.kind === "token_hash") {
        const { data: result, error: verifyError } = await supabase.auth.verifyOtp({ token_hash: callback.tokenHash, type: "recovery" });
        if (!active) return;
        if (verifyError || !acceptRecoverySession(result.session)) {
          setError("This reset link is invalid or expired. Request a new one.");
        }
        return;
      }
      if (callback.kind === "pkce") {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session && acceptRecoverySession(sessionData.session)) return;
        const { data: result, error: exchangeError } = await supabase.auth.exchangeCodeForSession(callback.code);
        if (!active) return;
        if (exchangeError || !acceptRecoverySession(result.session)) {
          setError("This reset link is invalid or expired. Request a new one.");
        }
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session && acceptRecoverySession(sessionData.session)) return;
      const { data: result, error: setSessionError } = await supabase.auth.setSession({
        access_token: callback.accessToken,
        refresh_token: callback.refreshToken,
      });
      if (!active) return;
      if (setSessionError || !acceptRecoverySession(result.session)) {
        setError("This reset link is invalid or expired. Request a new one.");
      }
    };
    void checkLink().catch(() => {
      if (active) setError("This reset link could not be verified. Request a new one.");
    }).finally(() => {
      if (active) setCheckingLink(false);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return <main className="flex min-h-screen items-center justify-center p-4"><form className="card-surface w-full max-w-sm space-y-4 p-6" onSubmit={async (event) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (!ready) return;
      if (password !== confirm) { setError("Passwords do not match."); return; }
      await finish({ data: { password } });
      await supabase.auth.signOut({ scope: "local" }); setDone(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Couldn't reset your password. Please try again."); }
    finally { setBusy(false); }
  }}>
    <h1 className="font-display text-xl font-semibold">{done ? "Password updated" : ready ? "Set a new password" : "Reset password"}</h1>
    {done ? <><p role="status" className="text-sm text-muted-foreground">Your password has changed and other sessions have been signed out. Two-factor authentication remains enabled.</p><Button asChild className="w-full"><Link to="/auth">Sign in</Link></Button></> : <>
      {ready ? <><label htmlFor="new-password" className="block text-sm">New password</label><PasswordInput id="new-password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        <label htmlFor="confirm-password" className="block text-sm">Confirm password</label><PasswordInput id="confirm-password" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></> : <>
        {checkingLink ? <p role="status" className="text-sm text-muted-foreground">Checking your password reset link…</p> : <p className="text-sm text-muted-foreground">Open the password reset link from your email on this device. No code is needed. If the link has expired, request a new one.</p>}</>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {ready && <Button disabled={busy} className="w-full">{busy ? "Please wait…" : "Update password"}</Button>}
      <Button asChild variant="ghost" className="w-full"><Link to="/forgot-password">Request new instructions</Link></Button></>}
  </form></main>;
}
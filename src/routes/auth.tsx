import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Dooars Khabar" },
      { name: "description", content: "Sign in to save stories, comment and upload your own news." },
      { property: "og:title", content: "Sign in — Dooars Khabar" },
      { property: "og:description", content: "Join Dooars Khabar." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [method, setMethod] = useState<"email" | "phone">("phone");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) nav({ to: "/", replace: true });
  }, [user, nav]);

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error("Google sign-in failed");
  };

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      setOtpSent(true);
      toast.success("Verification code sent by SMS");
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone: phone.trim(), token: otp.trim(), type: "sms" });
    setBusy(false);
    if (error) toast.error(error.message);
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: name } } });
      if (error) toast.error(error.message);
      else toast.success("Check your email to confirm your account");
    }
    setBusy(false);
  };

  const field = "h-12 w-full rounded-xl border bg-card px-4 outline-none focus:ring-2 focus:ring-ring";

  return (
    <main className="min-h-screen bg-brand px-5 pb-28 pt-14 text-primary-foreground">
      <div className="mx-auto max-w-sm animate-rise">
        <div className="text-center">
          <span className="font-display text-4xl font-black italic text-sky">Dooars</span>{" "}
          <span className="font-display text-4xl font-black">Khabar</span>
          <p className="mt-2 text-sm opacity-80">Read, share and report news from your area</p>
        </div>
        <div className="mt-8 rounded-3xl bg-card p-6 text-card-foreground shadow-card">
          <button onClick={google} className="flex h-12 w-full items-center justify-center rounded-full border font-semibold hover:bg-muted">Continue with Google</button>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or sign in with<span className="h-px flex-1 bg-border" /></div>
          <div className="mb-4 grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-semibold">
            <button type="button" onClick={() => setMethod("phone")} className={`rounded-full py-2 ${method === "phone" ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>Mobile OTP</button>
            <button type="button" onClick={() => setMethod("email")} className={`rounded-full py-2 ${method === "email" ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>Email</button>
          </div>
          {method === "phone" ? (
            otpSent ? (
              <form onSubmit={verifyOtp} className="space-y-3">
                <p className="text-sm text-muted-foreground">Enter the code sent to {phone}.</p>
                <input required inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="6-digit verification code" className={field} />
                <button disabled={busy} className="h-12 w-full rounded-full bg-sky font-bold text-secondary-foreground disabled:opacity-60">{busy ? "Verifying…" : "Verify and sign in"}</button>
                <button type="button" onClick={() => { setOtpSent(false); setOtp(""); }} className="w-full text-sm font-semibold text-primary">Change phone number</button>
              </form>
            ) : (
              <form onSubmit={sendOtp} className="space-y-3">
                <label htmlFor="phone" className="text-sm font-semibold">Mobile number with country code</label>
                <input id="phone" required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" className={field} />
                <button disabled={busy} className="h-12 w-full rounded-full bg-sky font-bold text-secondary-foreground disabled:opacity-60">{busy ? "Sending…" : "Send OTP"}</button>
                <p className="text-center text-xs text-muted-foreground">SMS verification requires phone sign-in to be enabled in Supabase.</p>
              </form>
            )
          ) : (
            <>
              <form onSubmit={submitEmail} className="space-y-3">
                {mode === "up" && <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={field} />}
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={field} />
                <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className={field} />
                <button disabled={busy} className="h-12 w-full rounded-full bg-sky font-bold text-secondary-foreground disabled:opacity-60">{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
              </form>
              <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-4 w-full text-center text-sm font-semibold text-primary">{mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}</button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

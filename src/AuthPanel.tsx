import { useState, useEffect } from "react";
import { MailCheck, KeyRound } from "lucide-react";
type Mode = "login" | "register" | "forgot" | "reset" | "verify" | "resend";
const labels = {
  login: "Sign in",
  register: "Create account",
  forgot: "Send reset link",
  reset: "Update password",
  verify: "Verify email",
  resend: "Resend verification",
};
export function AuthPanel({
  providers,
  mail,
  refresh,
  loggedIn = false,
}: {
  providers: string[];
  mail: boolean;
  refresh: () => Promise<void>;
  loggedIn?: boolean;
}) {
  const [link] = useState(() => new URLSearchParams(location.hash.slice(1)));
  const [mode, change] = useState<Mode>(
    link.has("reset") ? "reset" : link.has("verify") ? "verify" : "login",
  );
  const [email, setEmail] = useState(""),
    [busy, wait] = useState(false),
    [message, note] = useState(
      location.search.includes("oauthError=1")
        ? "Social sign-in failed. Try the original sign-in method for this account."
        : "",
    );
  useEffect(() => {
    if (location.hash || location.search.includes("oauthError="))
      history.replaceState(null, "", "/?dashboard=1");
  }, []);
  function go(next: Mode) {
    change(next);
    note("");
  }
  async function submit(op: Mode | "social", body: Record<string, unknown>) {
    wait(true);
    note("");
    try {
      const res = await fetch("/api/account?op=" + op, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "EMAIL_NOT_VERIFIED") {
          go("resend");
          note("Verify your email before signing in.");
          return;
        }
        if (res.status === 429)
          throw Error("Too many attempts. Please wait a few minutes.");
        if (op === "verify" || op === "reset") {
          go(op === "verify" ? "resend" : "forgot");
          throw Error("This link is invalid or expired. Request a new one.");
        }
        throw Error(data.message || "Please try again.");
      }
      if (op === "social" && data.url) {
        location.assign(data.url);
        return;
      }
      if (data.verification || op === "resend") {
        go("login");
        note(
          "If verification is needed, check your inbox and spam folder for a link valid for one hour.",
        );
        return;
      }
      if (op === "forgot") {
        go("login");
        note(
          "If this account exists, a reset link will arrive by email. It expires in 30 minutes.",
        );
        return;
      }
      if (op === "verify" || op === "reset") {
        go("login");
        note(
          op === "verify"
            ? "Email verified. You can now sign in."
            : "Password changed. Sign in with your new password.",
        );
        if (loggedIn) await refresh();
        return;
      }
      await refresh();
    } catch (e) {
      note(e instanceof Error ? e.message : "Please retry.");
    } finally {
      wait(false);
    }
  }
  const normal = mode === "login" || mode === "register";
  return (
    <div className="identity">
      <h3>
        {mode === "forgot"
          ? "Forgot password?"
          : mode === "reset"
            ? "Choose a new password"
            : mode === "verify"
              ? "Confirm your email"
              : mode === "resend"
                ? "Check your email address"
                : mode === "register"
                  ? "Create your account"
                  : "Access your saved work"}
      </h3>
      {normal && (
        <>
          <p>Sync reports across devices. Your resume stays in your browser.</p>
          {providers.length > 0 && (
            <div className="oauth">
              {providers.map((provider) => (
                <button
                  key={provider}
                  disabled={busy}
                  onClick={() => submit("social", { provider })}
                >
                  Continue with {provider === "github" ? "GitHub" : "Google"}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {mode === "verify" && (
        <p>
          <MailCheck /> Confirm your email address to finish verification.
        </p>
      )}
      {mode === "forgot" && (
        <p>Enter the email address you used to register.</p>
      )}
      <form
        key={mode}
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          if (mode === "reset" && fields.newPassword !== fields.confirm)
            return note("Passwords do not match.");
          delete fields.confirm;
          void submit(mode, { ...fields, token: link.get(mode) ?? undefined });
        }}
      >
        {mode === "register" && (
          <label>
            Display name
            <input required maxLength={60} name="name" autoComplete="name" />
          </label>
        )}
        {mode !== "reset" && mode !== "verify" && (
          <label>
            Email
            <input
              required
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {(normal || mode === "reset") && (
          <label>
            {mode === "reset" ? "New password" : "Password"}
            <input
              required
              minLength={10}
              maxLength={128}
              type="password"
              name={mode === "reset" ? "newPassword" : "password"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              placeholder="At least 10 characters"
            />
          </label>
        )}
        {mode === "reset" && (
          <label>
            Confirm password
            <input
              required
              type="password"
              name="confirm"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
            />
          </label>
        )}
        {mode === "register" && mail && (
          <small>
            We’ll send you a verification link before your first sign-in.
          </small>
        )}
        <button className="primary" disabled={busy}>
          <KeyRound />
          {busy ? "Please wait…" : labels[mode]}
        </button>
      </form>
      <div className="choices">
        {mode !== "login" ? (
          <button disabled={busy} onClick={() => go("login")}>
            Back to sign in
          </button>
        ) : (
          <>
            <button disabled={busy} onClick={() => go("register")}>
              Create a free account
            </button>
            {mail && (
              <>
                <button disabled={busy} onClick={() => go("forgot")}>
                  Forgot password?
                </button>
                <button disabled={busy} onClick={() => go("resend")}>
                  Resend verification
                </button>
              </>
            )}
          </>
        )}
      </div>
      {message && (
        <p role="status" className="scan">
          {message}
        </p>
      )}
    </div>
  );
}

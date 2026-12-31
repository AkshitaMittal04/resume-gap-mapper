import nodemailer from "nodemailer";

const user = process.env.GMAIL_USER?.trim();
const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
export const transport =
  user && pass
    ? nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user, pass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      })
    : null;

export function emailOptions(origin, mailer = transport, from = user) {
  if (!mailer) return {};
  const deliver =
    (kind) =>
    async ({ user: recipient, token }) => {
      const verify = kind === "verify";
      const subject = verify
        ? "Verify your Resume Gap Mapper email"
        : "Reset your Resume Gap Mapper password";
      const url = new URL("/?dashboard=1", origin);
      url.hash = new URLSearchParams({ [kind]: token }).toString();
      const message = verify
        ? "Confirm your email address to finish signing in."
        : "Choose a new password for your account.";
      const expiry = verify ? "one hour" : "30 minutes";
      await mailer.sendMail({
        from: { name: "Resume Gap Mapper", address: from },
        to: recipient.email,
        subject,
        text: [
          message,
          url.href,
          "This link expires in " +
            expiry +
            ". If you did not request this, ignore this email.",
        ].join("\n\n"),
        html:
          '<div style="font:16px/1.6 Arial;color:#163d36;max-width:520px;margin:auto"><h2>Resume Gap Mapper</h2><p>' +
          message +
          '</p><p><a style="display:inline-block;color:white;background:#096f61;border-radius:8px;padding:12px 20px" href="' +
          url.href +
          '">' +
          (verify ? "Verify email" : "Reset password") +
          "</a></p><p>This link expires in " +
          expiry +
          ". If you did not request this, ignore this email.</p></div>",
      });
    };
  return {
    verification: {
      sendVerificationEmail: deliver("verify"),
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
    },
    password: {
      requireEmailVerification: true,
      sendResetPassword: deliver("reset"),
      resetPasswordTokenExpiresIn: 1800,
      revokeSessionsOnPasswordReset: true,
    },
  };
}

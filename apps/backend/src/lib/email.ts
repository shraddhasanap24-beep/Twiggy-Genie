
import nodemailer from "nodemailer";
import { env } from "../config/env.js";

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string
) {
  await transporter.sendMail({
    from: `"Twiggy Genie" <${env.SMTP_USER}>`,
    to: email,
    subject: "Reset your Twiggy Genie password",
    text: `You requested a password reset. Open this link to reset your password: ${resetUrl}\n\nThis link expires in 15 minutes. If you did not request this, ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px;">
        <h2 style="color: #315b40;">Reset your password</h2>
        <p>You requested a password reset for your Twiggy Genie account.</p>
        <a href="${resetUrl}"
           style="display:inline-block;padding:12px 22px;background:#315b40;color:white;text-decoration:none;border-radius:8px;">
          Reset Password
        </a>
        <p>This link expires in 15 minutes.</p>
        <p>If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}

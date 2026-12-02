import crypto from 'node:crypto';
import tls from 'node:tls';
import net from 'node:net';

export interface OutboxEmail {
  id: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  type: 'verification' | 'password_reset' | 'otp' | 'security_alert' | 'reservation' | 'general';
  token?: string;
  sentAt: string;
}

export class MailerService {
  private devOutbox: OutboxEmail[] = [];
  private readonly maxOutboxSize = 100;

  public isSmtpConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && (process.env.SMTP_PASS || process.env.SMTP_PASSWORD));
  }

  private async sendViaSmtp(email: OutboxEmail): Promise<boolean> {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '465', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM || user || 'noreply@smartdine.ai';

    if (!host || !user || !pass) {
      return false;
    }

    return new Promise((resolve, reject) => {
      const isDirectTls = port === 465;
      const socket = isDirectTls
        ? tls.connect({ host, port, minVersion: 'TLSv1.2', rejectUnauthorized: false })
        : net.connect({ host, port });

      let step = 0;
      let buffer = '';

      const timeout = setTimeout(() => {
        socket.destroy();
        reject(new Error('SMTP connection timed out after 10s'));
      }, 10000);

      const send = (cmd: string) => {
        socket.write(cmd + '\r\n');
      };

      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        const lines = buffer.split('\r\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line) continue;
          const code = parseInt(line.slice(0, 3), 10);
          if (line[3] === '-') continue; // Multi-line response continuation

          if (step === 0 && code === 220) {
            step = 1;
            send(`EHLO localhost`);
          } else if (step === 1 && code === 250) {
            step = 2;
            send('AUTH LOGIN');
          } else if (step === 2 && code === 334) {
            step = 3;
            send(Buffer.from(user).toString('base64'));
          } else if (step === 3 && code === 334) {
            step = 4;
            send(Buffer.from(pass).toString('base64'));
          } else if (step === 4 && code === 235) {
            step = 5;
            send(`MAIL FROM:<${from}>`);
          } else if (step === 5 && code === 250) {
            step = 6;
            send(`RCPT TO:<${email.to}>`);
          } else if (step === 6 && code === 250) {
            step = 7;
            send('DATA');
          } else if (step === 7 && code === 354) {
            step = 8;
            const boundary = `SmartDine_${crypto.randomBytes(8).toString('hex')}`;
            const mime = [
              `From: "SmartDine AI" <${from}>`,
              `To: <${email.to}>`,
              `Subject: ${email.subject}`,
              `MIME-Version: 1.0`,
              `Content-Type: multipart/alternative; boundary="${boundary}"`,
              ``,
              `--${boundary}`,
              `Content-Type: text/plain; charset=utf-8`,
              ``,
              email.text,
              ``,
              `--${boundary}`,
              `Content-Type: text/html; charset=utf-8`,
              ``,
              email.html,
              ``,
              `--${boundary}--`,
              `.`
            ].join('\r\n');
            socket.write(mime + '\r\n');
          } else if (step === 8 && code === 250) {
            step = 9;
            send('QUIT');
            clearTimeout(timeout);
            socket.end();
            resolve(true);
          } else if (code >= 400) {
            clearTimeout(timeout);
            socket.destroy();
            reject(new Error(`SMTP server responded with error ${code}: ${line}`));
          }
        }
      });

      socket.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  public async sendEmail(params: {
    to: string;
    subject: string;
    text: string;
    html: string;
    type: 'verification' | 'password_reset' | 'otp' | 'security_alert' | 'reservation' | 'general';
    token?: string;
  }): Promise<OutboxEmail> {
    const email: OutboxEmail = {
      id: `mail-${crypto.randomUUID().slice(0, 8)}`,
      to: params.to.trim().toLowerCase(),
      subject: params.subject,
      text: params.text,
      html: params.html,
      type: params.type,
      token: params.token,
      sentAt: new Date().toISOString()
    };

    // Store in dev outbox for testing and local inspection
    this.devOutbox.unshift(email);
    if (this.devOutbox.length > this.maxOutboxSize) {
      this.devOutbox.pop();
    }

    if (this.isSmtpConfigured()) {
      try {
        await this.sendViaSmtp(email);
        console.log(`[Mailer:SMTP] Successfully sent "${email.subject}" to ${email.to} via ${process.env.SMTP_HOST}:${process.env.SMTP_PORT}`);
      } catch (err: any) {
        console.warn(`[Mailer:SMTP] Failed to send via SMTP (${err.message}). Stored in Dev Outbox.`);
      }
    } else {
      console.log(`[Mailer:Dev] Email to <${email.to}> | Subject: "${email.subject}"`);
      if (params.token) {
        console.log(`[Mailer:Dev] Action Token: ${params.token}`);
      }
      console.log(`[Mailer:Dev] (SMTP not configured in .env. To send real emails, set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)`);
    }

    return email;
  }

  public async sendVerificationEmail(to: string, name: string, token: string, baseUrl = 'http://localhost:3000'): Promise<OutboxEmail> {
    const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'Verify your email address - SmartDine AI';
    const text = `Hi ${name},\n\nThank you for signing up for SmartDine AI! Please verify your email by clicking the link below or using token:\n\n${verifyUrl}\n\nToken: ${token}\n\nThis link will expire in 24 hours.`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #ea580c;">Welcome to SmartDine AI</h2>
        <p>Hi ${name},</p>
        <p>Please confirm your email address to unlock table reservations, verified reviews, and dining preferences.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email Address</a>
        </p>
        <p style="color: #64748b; font-size: 13px;">Or copy and paste this link in your browser: ${verifyUrl}</p>
        <p style="color: #94a3b8; font-size: 12px;">This link will expire in 24 hours.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html, type: 'verification', token });
  }

  public async sendPasswordResetEmail(to: string, name: string, token: string, baseUrl = 'http://localhost:3000'): Promise<OutboxEmail> {
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'Reset your password - SmartDine AI';
    const text = `Hi ${name},\n\nWe received a request to reset your SmartDine AI password. Click the link below to choose a new password:\n\n${resetUrl}\n\nToken: ${token}\n\nThis link expires in 1 hour. If you did not request this, please ignore this email.`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #ea580c;">Password Reset Request</h2>
        <p>Hi ${name},</p>
        <p>We received a request to reset your SmartDine AI password. Click the button below to choose a new password:</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
        </p>
        <p style="color: #64748b; font-size: 13px;">Or copy and paste this link in your browser: ${resetUrl}</p>
        <p style="color: #94a3b8; font-size: 12px;">This single-use link expires in 1 hour. If you did not request a password reset, no action is needed.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html, type: 'password_reset', token });
  }

  public async sendOtpEmail(to: string, name: string, otp: string): Promise<OutboxEmail> {
    const subject = `Your SmartDine AI verification code: ${otp}`;
    const text = `Hi ${name},\n\nYour 6-digit verification code is: ${otp}\n\nThis code is valid for 10 minutes. Do not share this code with anyone.`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #ea580c;">Verification Code</h2>
        <p>Hi ${name},</p>
        <p>Here is your one-time verification code:</p>
        <div style="margin: 20px 0; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1c1917; background: #f5f5f4; padding: 16px; border-radius: 8px; text-align: center; font-family: monospace;">
          ${otp}
        </div>
        <p style="color: #64748b; font-size: 13px;">This code is valid for 10 minutes. If you did not request this, please change your password immediately.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html, type: 'otp', token: otp });
  }

  public async sendSecurityAlertEmail(to: string, name: string, details: { device?: string; ip?: string; time?: string }): Promise<OutboxEmail> {
    const subject = 'Security Alert: New Sign-In to your SmartDine AI account';
    const text = `Hi ${name},\n\nYour account was accessed from a new device:\n\nDevice: ${details.device || 'Unknown browser'}\nIP: ${details.ip || 'Unknown'}\nTime: ${details.time || new Date().toISOString()}\n\nIf this was not you, please log in and change your password immediately.`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #dc2626;">Security Alert: New Sign-In</h2>
        <p>Hi ${name},</p>
        <p>We detected a sign-in to your SmartDine AI account from a new device or location:</p>
        <ul style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px 24px; color: #991b1b; list-style: none;">
          <li><strong>Device:</strong> ${details.device || 'Unknown browser'}</li>
          <li><strong>IP Address:</strong> ${details.ip || 'Unknown'}</li>
          <li><strong>Timestamp:</strong> ${details.time || new Date().toISOString()}</li>
        </ul>
        <p style="color: #64748b; font-size: 13px;">If you recognize this activity, you can safely ignore this alert. If this wasn't you, sign in right away to revoke active sessions and update your password.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html, type: 'security_alert' });
  }

  public async sendReservationEmail(to: string, name: string, details: { restaurantName: string; date: string; time: string; guests: number; code: string }): Promise<OutboxEmail> {
    const subject = `Reservation Confirmed: ${details.restaurantName} - SmartDine AI`;
    const text = `Hi ${name},\n\nYour reservation at ${details.restaurantName} has been confirmed!\n\nDate: ${details.date}\nTime: ${details.time}\nParty: ${details.guests} guests\nConfirmation Code: ${details.code}\n\nWe look forward to serving you!`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #ea580c;">Table Reservation Confirmed!</h2>
        <p>Hi ${name},</p>
        <p>Your table has been reserved with the details below:</p>
        <div style="background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p><strong>Restaurant:</strong> ${details.restaurantName}</p>
          <p><strong>Date & Time:</strong> ${details.date} at ${details.time}</p>
          <p><strong>Party Size:</strong> ${details.guests} guests</p>
          <p><strong>Confirmation Code:</strong> <span style="font-family: monospace; font-weight: bold; color: #ea580c;">${details.code}</span></p>
        </div>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html, type: 'reservation' });
  }

  public getDevOutbox(): OutboxEmail[] {
    return [...this.devOutbox];
  }

  public getLatestEmailFor(email: string): OutboxEmail | undefined {
    return this.devOutbox.find((m) => m.to.toLowerCase() === email.toLowerCase());
  }

  public clearDevOutbox(): void {
    this.devOutbox = [];
  }
}

export const mailer = new MailerService();

import type { ReactElement } from "react";
import { render } from "@react-email/components";
import { Resend } from "resend";

export class EmailDeliveryError extends Error {
  readonly code: string;

  constructor(message: string, code = "EMAIL_DELIVERY_FAILED") {
    super(message);
    this.name = "EmailDeliveryError";
    this.code = code;
  }
}

export interface EmailClient {
  emails: {
    send(payload: {
      from: string;
      to: string;
      subject: string;
      html: string;
    }): Promise<{
      error: {
        message?: string;
        name?: string;
        statusCode?: number | null;
      } | null;
    }>;
  };
}

export function isLogOnlyEmailMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production" && env.EMAIL_DELIVERY_MODE === "log";
}

function getRecipientDomain(email: string): string {
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1 || atIndex === email.length - 1) return "unknown";
  return email.slice(atIndex + 1).toLowerCase();
}

export async function sendEmail(
  {
    to,
    subject,
    react,
  }: {
    to: string;
    subject: string;
    react: ReactElement;
  },
  deps?: {
    client?: EmailClient;
    env?: NodeJS.ProcessEnv;
    logger?: Pick<Console, "error" | "info">;
  },
): Promise<void> {
  const env = deps?.env ?? process.env;
  const logger = deps?.logger ?? console;
  const recipientDomain = getRecipientDomain(to);
  const from = `FitnessApp <${
    env.NODE_ENV === "development"
      ? "onboarding@resend.dev"
      : "henry@fitnessmgmt.tech"
  }>`;

  const html = await render(react);

  if (isLogOnlyEmailMode(env)) {
    logger.info(
      JSON.stringify({
        event: "email_delivery_logged",
        subject,
        recipientDomain,
        mode: "log",
      }),
    );
    return;
  }

  if (!deps?.client && !env.RESEND_API_KEY) {
    logger.error(
      JSON.stringify({
        event: "email_delivery_failed",
        code: "MISSING_API_KEY",
        subject,
        recipientDomain,
      }),
    );
    throw new EmailDeliveryError(
      "Email service is not configured",
      "MISSING_API_KEY",
    );
  }

  const client = deps?.client ?? new Resend(env.RESEND_API_KEY);

  try {
    const { error } = await client.emails.send({
      from,
      to,
      subject,
      html,
    });
    if (error) {
      logger.error(
        JSON.stringify({
          event: "email_delivery_failed",
          code: "RESEND_API_ERROR",
          subject,
          recipientDomain,
          errorName: error.name ?? "unknown",
          statusCode: error.statusCode ?? null,
          message: error.message ?? "Unknown email provider error",
        }),
      );
      throw new EmailDeliveryError(
        "Failed to send email. Please try again later.",
        "RESEND_API_ERROR",
      );
    }
  } catch (err) {
    if (err instanceof EmailDeliveryError) throw err;
    logger.error(
      JSON.stringify({
        event: "email_delivery_failed",
        code: "EMAIL_SEND_EXCEPTION",
        subject,
        recipientDomain,
        message: err instanceof Error ? err.message : "Unknown error",
      }),
    );
    throw new EmailDeliveryError(
      "Failed to send email. Please try again later.",
      "EMAIL_SEND_EXCEPTION",
    );
  }
}

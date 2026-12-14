import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { WebhookEvent } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";
import { ensureAppUserFromWebhook, syncClerkPublicMetadata } from "@/lib/server/clerk-app-user";
import { prisma } from "@/lib/server/prisma";

export async function POST(req: NextRequest) {
  const secret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!secret) {
    return new Response("Webhook secret not configured", { status: 500 });
  }

  let event: WebhookEvent;
  try {
    event = await verifyWebhook(req, { signingSecret: secret });
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  switch (event.type) {
    case "user.created":
    case "user.updated": {
      const { id, email_addresses, first_name, last_name } = event.data;
      const email = email_addresses[0]?.email_address;
      if (!email) break;
      const name =
        [first_name, last_name].filter(Boolean).join(" ").trim() || email.split("@")[0] || "User";
      const user = await ensureAppUserFromWebhook(id, email, name);
      await syncClerkPublicMetadata(id, user);
      break;
    }
    case "user.deleted": {
      const clerkUserId = event.data.id;
      await prisma.user.updateMany({
        where: { clerkUserId },
        data: { deletedAt: new Date(), clerkUserId: null },
      });
      break;
    }
    default:
      break;
  }

  return new Response("ok", { status: 200 });
}
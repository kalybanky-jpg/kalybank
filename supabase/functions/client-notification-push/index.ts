import { createClient } from "@supabase/supabase-js";
// @deno-types="npm:@types/web-push@3.6.4"
import webPush from "web-push";

import { classifyDeliveryHttpStatus } from "../_shared/delivery-policy.ts";
import { formatClientNotificationPush } from "../_shared/notification-push-i18n.ts";

const MAX_BODY_BYTES = 16_384;
const DELIVERY_TIMEOUT_MS = 5_000;
const NOTIFICATION_CONCURRENCY = 3;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const textEncoder = new TextEncoder();

type JsonObject = Record<string, unknown>;
type AdminClient = ReturnType<typeof createAdminClient>;

interface ClaimedNotificationRow {
  id: string;
  recipient_id: string;
  message_key: string;
  message_params: Record<string, unknown> | null;
  action_path: string | null;
  push_claim_token: string | null;
  push_attempts: number;
}

interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  endpoint_hash: string;
  p256dh: string;
  auth_key: string;
  expiration_time: number | null;
  failure_count: number;
}

interface VapidConfig {
  subject: string;
  publicKey: string;
  privateKey: string;
}

class ProcessingError extends Error {
  constructor(
    readonly code: string,
    readonly status = 500,
  ) {
    super(code);
  }
}

function jsonResponse(status: number, extra: JsonObject) {
  return Response.json(
    { ok: status >= 200 && status < 300, ...extra },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new ProcessingError(`missing_env_${name.toLowerCase()}`, 500);
  }
  return value;
}

function constantTimeEqual(expected: string, supplied: string) {
  const expectedBytes = textEncoder.encode(expected);
  const suppliedBytes = textEncoder.encode(supplied);
  let difference = expectedBytes.length ^ suppliedBytes.length;
  for (let index = 0; index < expectedBytes.length; index += 1) {
    difference |= expectedBytes[index] ^ (suppliedBytes[index] ?? 0);
  }
  return difference === 0;
}

function collectAllowedServerSecrets() {
  const secrets = new Set<string>();
  for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"]) {
    const value = Deno.env.get(name)?.trim();
    if (value && value.length >= 20) secrets.add(value);
  }

  const rawList = Deno.env.get("SUPABASE_SECRET_KEYS")?.trim();
  if (rawList) {
    if (rawList.startsWith("[")) {
      try {
        const parsed = JSON.parse(rawList);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (typeof entry === "string" && entry.trim().length >= 20) {
              secrets.add(entry.trim());
            }
          }
        }
      } catch {
        // Ignore malformed JSON list and fall through to comma split.
      }
    } else {
      for (const entry of rawList.split(",")) {
        const trimmed = entry.trim();
        if (trimmed.length >= 20) secrets.add(trimmed);
      }
    }
  }
  return Array.from(secrets);
}

function isAuthorizedServerRequest(request: Request) {
  const authHeader = request.headers.get("Authorization")?.trim() ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const apiKeyHeader = request.headers.get("apikey")?.trim() ?? "";
  const supplied = bearerToken || apiKeyHeader;
  if (!supplied || supplied.length < 20) return false;

  const allowedSecrets = collectAllowedServerSecrets();
  return allowedSecrets.some((secret) => constantTimeEqual(secret, supplied));
}

function createAdminClient() {
  return createClient(
    requiredEnv("SUPABASE_URL"),
    requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    },
  );
}

function isAllowedPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    ) return false;
    const host = url.hostname.toLowerCase();
    return host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" ||
      host === "push.apple.com" || host.endsWith(".push.apple.com") ||
      host === "notify.windows.com" || host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return null;
  const unpadded = value.replace(/=+$/, "");
  const padded = unpadded.replaceAll("-", "+").replaceAll("_", "/") +
    "=".repeat((4 - (unpadded.length % 4)) % 4);
  try {
    return Uint8Array.from(
      atob(padded),
      (character) => character.charCodeAt(0),
    );
  } catch {
    return null;
  }
}

function loadVapidConfig(): VapidConfig {
  const subject = requiredEnv("VAPID_SUBJECT");
  const publicKey = requiredEnv("VAPID_PUBLIC_KEY");
  const privateKey = requiredEnv("VAPID_PRIVATE_KEY");
  let subjectUrl: URL;
  try {
    subjectUrl = new URL(subject);
  } catch {
    throw new ProcessingError("invalid_env_vapid_subject", 500);
  }
  const decodedPublic = decodeBase64Url(publicKey);
  const decodedPrivate = decodeBase64Url(privateKey);
  const validSubject = !/[\r\n\u0000]/.test(subject) &&
    (subjectUrl.protocol === "https:"
      ? Boolean(
        subjectUrl.hostname && !subjectUrl.username && !subjectUrl.password,
      )
      : subjectUrl.protocol === "mailto:" &&
        /^[^\s@]+@[^\s@]+$/.test(subjectUrl.pathname));
  if (
    !validSubject ||
    decodedPublic?.byteLength !== 65 ||
    decodedPublic[0] !== 4 ||
    decodedPrivate?.byteLength !== 32
  ) {
    throw new ProcessingError("invalid_env_vapid_configuration", 500);
  }
  return { subject, publicKey, privateKey };
}

async function deleteSubscription(
  admin: AdminClient,
  subscription: PushSubscriptionRow,
) {
  await admin
    .from("push_subscriptions")
    .delete()
    .eq("id", subscription.id)
    .eq("user_id", subscription.user_id)
    .eq("endpoint_hash", subscription.endpoint_hash);
}

async function completePush(
  admin: AdminClient,
  notification: ClaimedNotificationRow,
  status: "sent" | "skipped" | "failed",
  error?: string,
) {
  if (!notification.push_claim_token) {
    throw new ProcessingError("missing_push_claim_token", 500);
  }
  const { error: completeError } = await admin.rpc(
    "complete_notification_push",
    {
      p_notification_id: notification.id,
      p_claim_token: notification.push_claim_token,
      p_status: status,
      ...(error ? { p_error: error.slice(0, 1000) } : {}),
    },
  );
  if (completeError) {
    throw new ProcessingError("push_completion_failed", 500);
  }
}

type DeviceOutcome =
  | { kind: "sent" }
  | { kind: "expired" }
  | { kind: "retryable"; error: string };

async function sendToSubscription(
  admin: AdminClient,
  notification: ClaimedNotificationRow,
  subscription: PushSubscriptionRow,
  payload: string,
  vapid: VapidConfig,
): Promise<DeviceOutcome> {
  if (
    !isAllowedPushEndpoint(subscription.endpoint) ||
    (subscription.expiration_time !== null &&
      subscription.expiration_time <= Date.now())
  ) {
    await deleteSubscription(admin, subscription);
    return { kind: "expired" };
  }

  let requestDetails: ReturnType<typeof webPush.generateRequestDetails>;
  try {
    requestDetails = webPush.generateRequestDetails(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
      },
      payload,
      {
        TTL: 86_400,
        urgency: "normal",
        topic: notification.id.replaceAll("-", "").slice(0, 32),
        vapidDetails: {
          subject: vapid.subject,
          publicKey: vapid.publicKey,
          privateKey: vapid.privateKey,
        },
      },
    );
  } catch {
    await deleteSubscription(admin, subscription);
    return { kind: "expired" };
  }

  let response: Response;
  try {
    response = await fetch(requestDetails.endpoint, {
      method: requestDetails.method,
      redirect: "error",
      headers: requestDetails.headers,
      body: requestDetails.body as BodyInit,
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
    });
  } catch {
    await admin
      .from("push_subscriptions")
      .update({
        failure_count: Math.min(1_000_000, subscription.failure_count + 1),
        last_error: "web_push_network_error",
      })
      .eq("id", subscription.id)
      .eq("user_id", subscription.user_id)
      .eq("endpoint_hash", subscription.endpoint_hash);
    return { kind: "retryable", error: "web_push_network_error" };
  }

  if (response.ok) {
    await admin
      .from("push_subscriptions")
      .update({
        last_success_at: new Date().toISOString(),
        failure_count: 0,
        last_error: null,
      })
      .eq("id", subscription.id)
      .eq("user_id", subscription.user_id)
      .eq("endpoint_hash", subscription.endpoint_hash);
    return { kind: "sent" };
  }

  if (
    response.status === 404 ||
    response.status === 410 ||
    classifyDeliveryHttpStatus(response.status) === "permanent_failure"
  ) {
    await deleteSubscription(admin, subscription);
    return { kind: "expired" };
  }

  const errorCode = `web_push_http_${response.status}`;
  await admin
    .from("push_subscriptions")
    .update({
      failure_count: Math.min(1_000_000, subscription.failure_count + 1),
      last_error: errorCode,
    })
    .eq("id", subscription.id)
    .eq("user_id", subscription.user_id)
    .eq("endpoint_hash", subscription.endpoint_hash);
  return { kind: "retryable", error: errorCode };
}

Deno.serve(async (request) => {
  try {
    if (request.method !== "POST") {
      return jsonResponse(405, { code: "method_not_allowed" });
    }
    if (!isAuthorizedServerRequest(request)) {
      return jsonResponse(401, { code: "unauthorized" });
    }

    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return jsonResponse(413, { code: "payload_too_large" });
    }

    let limit = 10;
    let recipientId: string | undefined;
    if (rawBody.trim()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        return jsonResponse(400, { code: "invalid_json" });
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResponse(400, { code: "invalid_payload" });
      }
      const body = parsed as Record<string, unknown>;
      if (body.limit !== undefined) {
        if (
          typeof body.limit !== "number" ||
          !Number.isInteger(body.limit) ||
          body.limit < 1 ||
          body.limit > 20
        ) {
          return jsonResponse(400, { code: "invalid_limit" });
        }
        limit = body.limit;
      }
      if (body.recipientId !== undefined) {
        if (
          typeof body.recipientId !== "string" ||
          !UUID_PATTERN.test(body.recipientId)
        ) {
          return jsonResponse(400, { code: "invalid_recipient_id" });
        }
        recipientId = body.recipientId;
      }
    }

    const admin = createAdminClient();
    const claimResult = recipientId
      ? await admin.rpc("claim_notification_pushes_for_recipient", {
        p_recipient_id: recipientId,
        p_limit: limit,
      })
      : await admin.rpc("claim_notification_pushes", { p_limit: limit });

    if (claimResult.error) {
      throw new ProcessingError("push_claim_failed", 500);
    }

    const jobs = (claimResult.data ?? []) as ClaimedNotificationRow[];
    if (jobs.length === 0) {
      return jsonResponse(200, {
        claimed: 0,
        sent: 0,
        skipped: 0,
        failed: 0,
        devicesSent: 0,
        devicesExpired: 0,
      });
    }

    const { data: brandRow } = await admin
      .from("brand_settings")
      .select("bank_name")
      .eq("singleton", true)
      .maybeSingle();
    const bankName =
      typeof brandRow?.bank_name === "string" && brandRow.bank_name.trim()
        ? brandRow.bank_name.trim()
        : "Monalyz";

    let cachedVapid: VapidConfig | null = null;
    const getVapid = () => {
      cachedVapid ??= loadVapidConfig();
      return cachedVapid;
    };

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    let devicesSent = 0;
    let devicesExpired = 0;
    let nextIndex = 0;

    const processNext = async (): Promise<void> => {
      const index = nextIndex;
      nextIndex += 1;
      const notification = jobs[index];
      if (!notification) return;

      try {
        const [profileResult, subscriptionResult] = await Promise.all([
          admin
            .from("profiles")
            .select("preferred_language,access_status")
            .eq("user_id", notification.recipient_id)
            .maybeSingle(),
          admin
            .from("push_subscriptions")
            .select(
              "id,user_id,endpoint,endpoint_hash,p256dh,auth_key,expiration_time,failure_count",
            )
            .eq("user_id", notification.recipient_id),
        ]);

        if (profileResult.error || subscriptionResult.error) {
          throw new ProcessingError("push_context_lookup_failed", 500);
        }

        if (profileResult.data?.access_status !== "active") {
          await completePush(admin, notification, "skipped");
          skipped += 1;
          await processNext();
          return;
        }

        const subscriptions =
          (subscriptionResult.data ?? []) as PushSubscriptionRow[];
        if (subscriptions.length === 0) {
          await completePush(admin, notification, "skipped");
          skipped += 1;
          await processNext();
          return;
        }

        const vapid = getVapid();
        const pushPayload = JSON.stringify(
          formatClientNotificationPush({
            id: notification.id,
            messageKey: notification.message_key,
            messageParams: notification.message_params,
            actionPath: notification.action_path,
            language: profileResult.data.preferred_language,
            bankName,
          }),
        );

        const outcomes = await Promise.all(
          subscriptions.map((subscription) =>
            sendToSubscription(
              admin,
              notification,
              subscription,
              pushPayload,
              vapid,
            )
          ),
        );

        let sentForNotification = 0;
        let firstRetryableError: string | undefined;
        for (const outcome of outcomes) {
          if (outcome.kind === "sent") {
            sentForNotification += 1;
            devicesSent += 1;
          } else if (outcome.kind === "expired") {
            devicesExpired += 1;
          } else if (!firstRetryableError) {
            firstRetryableError = outcome.error;
          }
        }

        if (sentForNotification > 0) {
          await completePush(admin, notification, "sent");
          sent += 1;
        } else if (firstRetryableError) {
          await completePush(
            admin,
            notification,
            "failed",
            firstRetryableError,
          );
          failed += 1;
        } else {
          await completePush(admin, notification, "skipped");
          skipped += 1;
        }
      } catch (caughtError) {
        const message = caughtError instanceof Error
          ? caughtError.message
          : "push_processing_error";
        try {
          await completePush(admin, notification, "failed", message);
        } catch {
          // Stale claim expiry will unlock it for retry.
        }
        failed += 1;
      }

      await processNext();
    };

    await Promise.all(
      Array.from(
        { length: Math.min(NOTIFICATION_CONCURRENCY, jobs.length) },
        () => processNext(),
      ),
    );

    return jsonResponse(200, {
      claimed: jobs.length,
      sent,
      skipped,
      failed,
      devicesSent,
      devicesExpired,
    });
  } catch (unknownError) {
    const error = unknownError instanceof ProcessingError
      ? unknownError
      : new ProcessingError("unexpected_push_worker_error", 500);
    return jsonResponse(error.status, { code: error.code });
  }
});

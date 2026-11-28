export const CLIENT_PUSH_BROWSER_BATCH_SIZE = 10;
export const CLIENT_PUSH_SCHEDULED_BATCH_SIZE = 10;
export const CLIENT_PUSH_DISPATCH_TIMEOUT_MS = 4_000;

export interface ClientPushDispatchResult {
  claimed: number;
  sent: number;
  skipped: number;
  failed: number;
  devicesSent: number;
  devicesExpired: number;
}

type FetchLike = typeof fetch;
type Environment = Readonly<Record<string, string | undefined>>;

interface DispatchClientNotificationPushesOptions {
  supabaseUrl?: string;
  serviceKey?: string;
  recipientId?: string;
  limit?: number;
  timeoutMs?: number;
  environment?: Environment;
  fetchImpl?: FetchLike;
}

function requiredSupabaseUrl(
  supabaseUrl: string | undefined,
  environment: Environment,
) {
  const value = supabaseUrl?.trim() || environment.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!value) {
    throw new Error('Configuration push manquante : NEXT_PUBLIC_SUPABASE_URL.');
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Configuration push invalide : NEXT_PUBLIC_SUPABASE_URL.');
  }

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error('Configuration push invalide : NEXT_PUBLIC_SUPABASE_URL.');
  }
  return url.toString().replace(/\/$/, '');
}

function requiredServiceKey(
  serviceKey: string | undefined,
  environment: Environment,
) {
  const value =
    serviceKey?.trim() ||
    environment.SUPABASE_SECRET_KEY?.trim() ||
    environment.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!value || /replace|changeme|your[-_]/i.test(value)) {
    throw new Error('Configuration push manquante : SUPABASE_SECRET_KEY.');
  }
  return value;
}

function normalizedBatchLimit(value: number) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 20) {
    throw new Error('Taille de lot push invalide.');
  }
  return value;
}

export async function dispatchClientNotificationPushes(
  options: DispatchClientNotificationPushesOptions = {},
): Promise<ClientPushDispatchResult> {
  const environment = options.environment ?? process.env;
  const supabaseUrl = requiredSupabaseUrl(options.supabaseUrl, environment);
  const serviceKey = requiredServiceKey(options.serviceKey, environment);
  const limit = normalizedBatchLimit(
    options.limit ?? CLIENT_PUSH_BROWSER_BATCH_SIZE,
  );
  const timeoutMs = options.timeoutMs ?? CLIENT_PUSH_DISPATCH_TIMEOUT_MS;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) {
    throw new Error('Délai du worker push invalide.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(
      `${supabaseUrl}/functions/v1/client-notification-push`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          limit,
          ...(options.recipientId ? { recipientId: options.recipientId } : {}),
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Le worker push a répondu ${response.status}: ${body.slice(0, 200)}`,
      );
    }

    const payload = (await response.json()) as Partial<ClientPushDispatchResult>;
    return {
      claimed: Number(payload.claimed ?? 0),
      sent: Number(payload.sent ?? 0),
      skipped: Number(payload.skipped ?? 0),
      failed: Number(payload.failed ?? 0),
      devicesSent: Number(payload.devicesSent ?? 0),
      devicesExpired: Number(payload.devicesExpired ?? 0),
    };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Délai du worker push dépassé (${timeoutMs} ms).`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

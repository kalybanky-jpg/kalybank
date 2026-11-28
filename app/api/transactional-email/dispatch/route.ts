import type { NextRequest } from 'next/server';
import {
  getTransactionalEmailConfig,
} from '@/lib/server/transactional-email';
import {
  CLIENT_PUSH_BROWSER_BATCH_SIZE,
  dispatchClientNotificationPushes,
} from '@/lib/server/notification-push-dispatch';
import {
  createTransactionalEmailPrivilegedClient,
  dispatchTransactionalEmailBatch,
  TRANSACTIONAL_EMAIL_BROWSER_BATCH_SIZE,
} from '@/lib/server/transactional-email-dispatch';
import {
  isSameOriginMutation,
  noStoreJson,
} from '@/lib/server/api';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return noStoreJson({ error: 'Origine refusée.' }, 403);
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return noStoreJson({ error: 'Authentification requise.' }, 401);
  }

  let config: ReturnType<typeof getTransactionalEmailConfig> | null = null;
  let worker: ReturnType<typeof createTransactionalEmailPrivilegedClient> | null = null;
  let emailConfigError: unknown = null;
  try {
    config = getTransactionalEmailConfig();
    worker = createTransactionalEmailPrivilegedClient();
  } catch (error) {
    emailConfigError = error;
  }

  const { data: role, error: roleError } = await supabase.rpc('current_app_role');
  if (roleError) {
    return noStoreJson({ error: 'Rôle applicatif indisponible.' }, 403);
  }

  const scopedRecipientId = role === 'admin' ? undefined : user.id;

  const [emailOutcome, pushOutcome] = await Promise.allSettled([
    config && worker
      ? dispatchTransactionalEmailBatch({
          client: worker,
          config,
          limit: TRANSACTIONAL_EMAIL_BROWSER_BATCH_SIZE,
          recipientId: scopedRecipientId,
        })
      : Promise.reject(
          emailConfigError ?? new Error('Fournisseur e-mail non configuré.'),
        ),
    dispatchClientNotificationPushes({
      limit: CLIENT_PUSH_BROWSER_BATCH_SIZE,
      recipientId: scopedRecipientId,
    }),
  ]);

  const emailResult =
    emailOutcome.status === 'fulfilled' ? emailOutcome.value : null;
  const pushResult =
    pushOutcome.status === 'fulfilled' ? pushOutcome.value : null;

  if (!emailResult && !pushResult) {
    if (emailConfigError) {
      return noStoreJson(
        {
          error:
            emailConfigError instanceof Error
              ? emailConfigError.message
              : 'Fournisseur e-mail non configuré.',
        },
        503,
      );
    }
    const reason =
      emailOutcome.status === 'rejected' ? emailOutcome.reason : null;
    return noStoreJson(
      {
        error:
          reason instanceof Error
            ? reason.message
            : 'Dispatch des notifications impossible.',
      },
      400,
    );
  }

  return noStoreJson({
    claimed: emailResult?.claimed ?? 0,
    sent: emailResult?.sent ?? 0,
    failed: emailResult?.failed ?? 0,
    push: pushResult ?? {
      claimed: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      devicesSent: 0,
      devicesExpired: 0,
    },
  });
}

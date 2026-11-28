import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import { NOTIFICATION_MESSAGE_KEYS } from '../lib/domain/notifications';
import { SUPPORTED_LANGUAGES } from '../lib/language';
import { dispatchClientNotificationPushes } from '../lib/server/notification-push-dispatch';
import {
  formatClientNotificationPush,
  resolveClientPushLanguage,
} from '../supabase/functions/_shared/notification-push-i18n';

const internalWording =
  /chef d’agence|hors de Monalyz|réservation interne|position courante|décaissement en interne|branch manager|outside Monalyz|internal hold|current position|internally|Filialleitung|außerhalb von Monalyz|interne Reservierung|Monalyz-Position|jefe de sucursal|fuera de Monalyz|retención interna|posición corriente/i;

test('toutes les notifications client disposent de notifications push localisées dans les six langues', () => {
  for (const language of SUPPORTED_LANGUAGES) {
    for (const key of NOTIFICATION_MESSAGE_KEYS) {
      const payload = formatClientNotificationPush({
        id: 'notif-1',
        messageKey: key,
        messageParams:
          key === 'account_credited'
            ? { amountMinor: 125050, currency: 'EUR', reference: 'ADJ-123' }
            : key === 'transfer_submitted'
              ? { requiredFeeAmountMinor: 15000, currency: 'EUR' }
              : {},
        actionPath: '/myaccount',
        language,
        bankName: 'Monalyz',
      });

      assert.match(payload.title, /\S/, `${language}.${key} title`);
      assert.match(payload.body, /\S/, `${language}.${key} body`);
      assert.doesNotMatch(payload.body, /—/, `${language}.${key} no placeholder dash`);
      assert.doesNotMatch(payload.title, internalWording, `${language}.${key} title`);
      assert.doesNotMatch(payload.body, internalWording, `${language}.${key} body`);
      assert.equal(payload.url, '/myaccount');
      assert.equal(payload.tag, 'notification-notif-1');
    }
  }
});

test('account_credited push formate le montant et respecte la langue utilisateur', () => {
  const frPush = formatClientNotificationPush({
    id: '11111111-2222-4333-8444-555555555555',
    messageKey: 'account_credited',
    messageParams: { amountMinor: 250000, currency: 'EUR' },
    actionPath: '/myaccount',
    language: 'fr',
    bankName: 'Monalyz',
  });
  assert.match(frPush.title, /crédité/i);
  assert.match(frPush.body, /2[\s\u202f]500,00\s*€/);

  const itPush = formatClientNotificationPush({
    id: '11111111-2222-4333-8444-555555555555',
    messageKey: 'account_credited',
    messageParams: { amountMinor: 50000, currency: 'USD' },
    actionPath: 'https://evil.example/redirect',
    language: 'it-IT',
    bankName: 'Monalyz',
  });
  assert.match(itPush.title, /Conto accreditato/);
  assert.match(itPush.body, /Suo conto Monalyz/);
  assert.equal(itPush.url, '/myaccount');

  const nlPush = formatClientNotificationPush({
    id: '11111111-2222-4333-8444-555555555555',
    messageKey: 'transfer_check_validated',
    messageParams: {},
    actionPath: '//evil.example',
    language: 'nl',
    bankName: 'Monalyz',
  });
  assert.match(nlPush.title, /Overboekingscontrole/);
  assert.match(nlPush.body, /uw overboeking/i);
  assert.equal(nlPush.url, '/myaccount');

  assert.equal(resolveClientPushLanguage('pt-BR'), 'fr');
});

test('dispatchClientNotificationPushes appelle l’Edge Function avec autorisation serveur et délai borné', async () => {
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  const fetchMock = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedInit = init;
    return Response.json({
      ok: true,
      claimed: 2,
      sent: 1,
      skipped: 1,
      failed: 0,
      devicesSent: 1,
      devicesExpired: 0,
    });
  }) as typeof fetch;

  const result = await dispatchClientNotificationPushes({
    supabaseUrl: 'https://project.supabase.co/',
    serviceKey: 'sb_secret_valid_test_key_123456',
    recipientId: 'user-123',
    limit: 5,
    fetchImpl: fetchMock,
  });

  assert.equal(
    capturedUrl,
    'https://project.supabase.co/functions/v1/client-notification-push',
  );
  assert.equal(capturedInit?.method, 'POST');
  assert.equal(
    new Headers(capturedInit?.headers).get('Authorization'),
    'Bearer sb_secret_valid_test_key_123456',
  );
  assert.deepEqual(JSON.parse(String(capturedInit?.body)), {
    limit: 5,
    recipientId: 'user-123',
  });
  assert.deepEqual(result, {
    claimed: 2,
    sent: 1,
    skipped: 1,
    failed: 0,
    devicesSent: 1,
    devicesExpired: 0,
  });

  await assert.rejects(
    () =>
      dispatchClientNotificationPushes({
        supabaseUrl: 'https://project.supabase.co',
        serviceKey: 'sb_secret_valid_test_key_123456',
        fetchImpl: (async () => new Response('unauthorized', { status: 401 })) as typeof fetch,
      }),
    /Le worker push a répondu 401/,
  );

  await assert.rejects(
    () =>
      dispatchClientNotificationPushes({
        supabaseUrl: 'https://project.supabase.co',
        serviceKey: 'sb_secret_valid_test_key_123456',
        timeoutMs: 15,
        fetchImpl: ((_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('aborted', 'AbortError'));
            });
          })) as typeof fetch,
      }),
    /Délai du worker push dépassé \(15 ms\)/,
  );
});

test('les routes et le store déclenchent la notification push après chaque mutation client', async () => {
  const [dispatchRoute, storeSource, workerSource] = await Promise.all([
    readFile(
      path.join(process.cwd(), 'app/api/transactional-email/dispatch/route.ts'),
      'utf8',
    ),
    readFile(path.join(process.cwd(), 'lib/store.tsx'), 'utf8'),
    readFile(
      path.join(process.cwd(), 'netlify/functions/transactional-email-worker.ts'),
      'utf8',
    ),
  ]);

  assert.match(dispatchRoute, /dispatchClientNotificationPushes/);
  assert.match(dispatchRoute, /recipientId:\s*scopedRecipientId/);
  assert.match(
    storeSource,
    /issueOfficialDocument[\s\S]*?await refreshData\(\);\s*void dispatchTransactionalEmails\(\);/,
  );
  assert.match(workerSource, /dispatchClientNotificationPushes/);
});

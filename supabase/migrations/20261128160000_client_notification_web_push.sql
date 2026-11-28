-- Extend public.notifications with durable Web Push outbox state,
-- include transfer_check_validated in in-app/push notifications,
-- and expose service_role-only push claim/completion RPCs.

alter table public.notifications
  drop constraint if exists notifications_message_key_check;

alter table public.notifications
  add constraint notifications_message_key_check
  check (
    message_key in (
      'generic_info',
      'transfer_submitted', 'transfer_check_validated', 'transfer_approved', 'transfer_completed', 'transfer_rejected', 'transfer_failed',
      'loan_submitted', 'loan_approved', 'loan_disbursed', 'loan_rejected', 'loan_failed',
      'kyc_submitted', 'kyc_information_requested', 'kyc_resubmitted', 'kyc_approved', 'kyc_rejected',
      'document_available',
      'account_credited'
    )
  );

create or replace function private.normalize_notification_localization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  searchable text := lower(coalesce(new.title, '') || ' ' || coalesce(new.message, ''));
begin
  if new.message_key is null or new.message_key not in (
    'generic_info',
    'transfer_submitted', 'transfer_check_validated', 'transfer_approved', 'transfer_completed', 'transfer_rejected', 'transfer_failed',
    'loan_submitted', 'loan_approved', 'loan_disbursed', 'loan_rejected', 'loan_failed',
    'kyc_submitted', 'kyc_information_requested', 'kyc_resubmitted', 'kyc_approved', 'kyc_rejected',
    'document_available',
    'account_credited'
  ) then
    new.message_key := case
      when new.notification_type = 'info' and searchable like '%document%' then 'document_available'
      when new.notification_type = 'transfer' and searchable ~ '(effectué|exécuté|completed|settlement confirmed|ausgeführt|realizado|ejecutad)' then 'transfer_completed'
      when new.notification_type = 'transfer' and searchable ~ '(refus|reject|abgelehnt|rechaz)' then 'transfer_rejected'
      when new.notification_type = 'transfer' and searchable ~ '(échec|échoué|failed|fehlgeschlagen|fallid|no se pudo)' then 'transfer_failed'
      when new.notification_type = 'transfer' and searchable ~ '(validé|approved|genehmigt|aprob)' then 'transfer_approved'
      when new.notification_type = 'transfer' then 'transfer_submitted'
      when new.notification_type = 'loan' and searchable ~ '(décaissé|versé|paid|disbursed|ausgezahlt|abonado|desembols)' then 'loan_disbursed'
      when new.notification_type = 'loan' and searchable ~ '(refus|reject|abgelehnt|rechaz)' then 'loan_rejected'
      when new.notification_type = 'loan' and searchable ~ '(échec|échoué|failed|fehlgeschlagen|fallid|no se pudo)' then 'loan_failed'
      when new.notification_type = 'loan' and searchable ~ '(validé|approved|genehmigt|aprob)' then 'loan_approved'
      when new.notification_type = 'loan' then 'loan_submitted'
      when new.notification_type = 'kyc' and searchable ~ '(complément|additional|zusätz|adicional|action requise|required)' then 'kyc_information_requested'
      when new.notification_type = 'kyc' and searchable ~ '(correction|resubmi|erneut|reenvi)' then 'kyc_resubmitted'
      when new.notification_type = 'kyc' and searchable ~ '(approuv|confirm|approved|bestätigt|aprob)' then 'kyc_approved'
      when new.notification_type = 'kyc' and searchable ~ '(rejet|reject|abgelehnt|rechaz)' then 'kyc_rejected'
      when new.notification_type = 'kyc' then 'kyc_submitted'
      else 'generic_info'
    end;
  end if;

  if new.message_params is null or jsonb_typeof(new.message_params) <> 'object' then
    new.message_params := '{}'::jsonb;
  end if;

  -- Known events keep canonical French audit copy. Unknown historical entries
  -- retain their original audit text and are localized generically by clients.
  if new.message_key <> 'generic_info' then
    new.title := case new.message_key
      when 'transfer_submitted' then 'Virement enregistré'
      when 'transfer_check_validated' then 'Contrôle de virement validé'
      when 'transfer_approved' then 'Virement approuvé'
      when 'transfer_completed' then 'Virement exécuté'
      when 'transfer_rejected' then 'Virement refusé'
      when 'transfer_failed' then 'Virement non exécuté'
      when 'loan_submitted' then 'Demande de prêt enregistrée'
      when 'loan_approved' then 'Prêt approuvé'
      when 'loan_disbursed' then 'Prêt versé'
      when 'loan_rejected' then 'Demande de prêt refusée'
      when 'loan_failed' then 'Versement du prêt interrompu'
      when 'kyc_submitted' then 'Dossier d’identité transmis'
      when 'kyc_information_requested' then 'Informations complémentaires requises'
      when 'kyc_resubmitted' then 'Corrections transmises'
      when 'kyc_approved' then 'Identité vérifiée'
      when 'kyc_rejected' then 'Vérification d’identité non aboutie'
      when 'document_available' then 'Nouveau document disponible'
      when 'account_credited' then 'Compte crédité'
    end;
    new.message := case new.message_key
      when 'transfer_submitted' then 'L’instruction de virement a été transmise pour vérification.'
      when 'transfer_check_validated' then 'Une étape de validation de votre virement a été confirmée.'
      when 'transfer_approved' then 'Le virement a été approuvé pour exécution.'
      when 'transfer_completed' then 'Le virement a été exécuté avec succès.'
      when 'transfer_rejected' then 'L’instruction de virement n’a pas été acceptée.'
      when 'transfer_failed' then 'Le virement n’a pas pu être exécuté.'
      when 'loan_submitted' then 'La demande de prêt a été transmise pour analyse.'
      when 'loan_approved' then 'La demande de prêt a été approuvée.'
      when 'loan_disbursed' then 'Les fonds du prêt ont été crédités sur le compte.'
      when 'loan_rejected' then 'La demande de prêt n’a pas été acceptée.'
      when 'loan_failed' then 'Le versement du prêt n’a pas pu être finalisé.'
      when 'kyc_submitted' then 'Le dossier d’identité a été transmis pour vérification.'
      when 'kyc_information_requested' then 'Des éléments complémentaires sont nécessaires pour vérifier l’identité.'
      when 'kyc_resubmitted' then 'Les corrections ont été transmises pour vérification.'
      when 'kyc_approved' then 'La vérification de l’identité est terminée.'
      when 'kyc_rejected' then 'Le dossier d’identité n’a pas pu être validé.'
      when 'document_available' then 'Un nouveau document officiel est disponible dans l’espace client.'
      when 'account_credited' then 'Votre compte a été crédité.'
    end;
  end if;

  return new;
end;
$$;

revoke all on function private.normalize_notification_localization()
  from public, anon, authenticated;
grant execute on function private.normalize_notification_localization()
  to service_role;

create or replace function private.enqueue_transfer_check_validation_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  transfer_row public.transfer_intents;
  fee_row public.transfer_control_fees;
  recipient_email text;
  next_fee_minor bigint := 0;
begin
  select transfer.*
  into transfer_row
  from public.transfer_intents as transfer
  where transfer.id = new.transfer_id;

  if not found then
    return new;
  end if;

  select profile.email
  into recipient_email
  from public.profiles as profile
  where profile.user_id = transfer_row.owner_id;

  if recipient_email is null then
    return new;
  end if;

  select fee.*
  into fee_row
  from public.transfer_control_fees as fee
  where fee.currency = transfer_row.currency;

  case new.check_kind
    when 'dual_review' then
      if coalesce(fee_row.escalation_fee_mode, 'fixed') = 'percentage' then
        next_fee_minor := round(transfer_row.amount_minor * (coalesce(fee_row.escalation_fee_rate, 1.50) / 100.0))::bigint;
      else
        next_fee_minor := coalesce(fee_row.escalation_fee_minor, 25000);
      end if;
    when 'escalation' then
      if coalesce(fee_row.compliance_fee_mode, 'fixed') = 'percentage' then
        next_fee_minor := round(transfer_row.amount_minor * (coalesce(fee_row.compliance_fee_rate, 2.00) / 100.0))::bigint;
      else
        next_fee_minor := coalesce(fee_row.compliance_fee_minor, 35000);
      end if;
    when 'compliance' then
      if coalesce(fee_row.final_authorization_fee_mode, 'fixed') = 'percentage' then
        next_fee_minor := round(transfer_row.amount_minor * (coalesce(fee_row.final_authorization_fee_rate, 2.50) / 100.0))::bigint;
      else
        next_fee_minor := coalesce(fee_row.final_authorization_fee_minor, 50000);
      end if;
    else
      next_fee_minor := 0;
  end case;

  insert into public.transactional_email_outbox (
    event_key,
    recipient_id,
    recipient_email,
    template_key,
    entity_type,
    entity_id,
    payload
  ) values (
    'transfer_review_checks:' || new.id::text || ':completed',
    transfer_row.owner_id,
    recipient_email,
    'transfer_check_validated',
    'transfer',
    transfer_row.id,
    jsonb_build_object(
      'checkKind', new.check_kind,
      'amountMinor', transfer_row.amount_minor,
      'currency', transfer_row.currency,
      'recipientName', transfer_row.recipient_name,
      'requiredFeeAmountMinor', next_fee_minor,
      'actionPath', '/myaccount'
    )
  )
  on conflict (event_key) do nothing;

  insert into public.notifications (
    recipient_id,
    title,
    message,
    notification_type,
    message_key,
    message_params,
    action_path
  ) values (
    transfer_row.owner_id,
    'Contrôle de virement validé',
    'Une étape de validation de votre virement a été confirmée.',
    'transfer',
    'transfer_check_validated',
    jsonb_build_object(
      'checkKind', new.check_kind,
      'amountMinor', transfer_row.amount_minor,
      'currency', transfer_row.currency,
      'requiredFeeAmountMinor', next_fee_minor
    ),
    '/myaccount'
  );

  return new;
end;
$$;

revoke all on function private.enqueue_transfer_check_validation_email()
  from public, anon, authenticated, service_role;

alter table public.notifications
  add column if not exists push_status text not null default 'pending',
  add column if not exists push_attempts integer not null default 0,
  add column if not exists push_claim_token uuid,
  add column if not exists push_claimed_at timestamptz,
  add column if not exists push_sent_at timestamptz,
  add column if not exists push_last_error text;

update public.notifications
set push_status = 'skipped'
where push_status = 'pending';

alter table public.notifications
  drop constraint if exists notifications_push_status_check,
  drop constraint if exists notifications_push_attempts_check,
  drop constraint if exists notifications_push_last_error_check,
  drop constraint if exists notifications_push_sent_check;

alter table public.notifications
  add constraint notifications_push_status_check
    check (push_status in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  add constraint notifications_push_attempts_check
    check (push_attempts between 0 and 5),
  add constraint notifications_push_last_error_check
    check (push_last_error is null or char_length(push_last_error) <= 1000),
  add constraint notifications_push_sent_check
    check (
      (push_status = 'sent' and push_sent_at is not null)
      or (push_status <> 'sent' and push_sent_at is null)
    );

create index if not exists notifications_push_pending_idx
  on public.notifications (push_status, push_claimed_at, created_at)
  where push_status in ('pending', 'sending') and push_attempts < 5;

create or replace function private.claim_notification_pushes_internal(
  p_limit integer,
  p_recipient_id uuid
)
returns setof public.notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  worker_role text := coalesce((select auth.jwt() ->> 'role'), '');
begin
  if worker_role <> 'service_role' then
    raise exception 'PUSH_WORKER_PERMISSION_REQUIRED' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 20 then
    raise exception 'INVALID_PUSH_BATCH_SIZE' using errcode = '22023';
  end if;

  update public.notifications
  set
    push_status = 'failed',
    push_claim_token = null,
    push_last_error =
      'Nombre maximal de tentatives atteint après expiration de la réclamation.'
  where push_status = 'sending'
    and push_attempts >= 5
    and push_claimed_at < now() - interval '10 minutes'
    and (p_recipient_id is null or recipient_id = p_recipient_id);

  return query
  with claimable as (
    select notification.id
    from public.notifications as notification
    where notification.push_attempts < 5
      and (p_recipient_id is null or notification.recipient_id = p_recipient_id)
      and exists (
        select 1
        from public.profiles as profile
        where profile.user_id = notification.recipient_id
          and profile.access_status = 'active'
      )
      and (
        (
          notification.push_status = 'pending'
          and (
            notification.push_attempts = 0
            or notification.push_claimed_at <= now() - (
              least(
                30,
                power(2, greatest(notification.push_attempts - 1, 0))::integer
              ) * interval '1 minute'
            )
          )
        )
        or (
          notification.push_status = 'sending'
          and notification.push_claimed_at < now() - interval '10 minutes'
        )
      )
    order by notification.created_at
    limit p_limit
    for update skip locked
  )
  update public.notifications as notification
  set
    push_status = 'sending',
    push_attempts = notification.push_attempts + 1,
    push_claim_token = gen_random_uuid(),
    push_claimed_at = now(),
    push_last_error = null
  from claimable
  where notification.id = claimable.id
  returning notification.*;
end;
$$;

revoke all on function private.claim_notification_pushes_internal(integer, uuid)
  from public, anon, authenticated, service_role;

create or replace function public.claim_notification_pushes(
  p_limit integer default 10
)
returns setof public.notifications
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  select *
  from private.claim_notification_pushes_internal(p_limit, null);
end;
$$;

create or replace function public.claim_notification_pushes_for_recipient(
  p_recipient_id uuid,
  p_limit integer default 10
)
returns setof public.notifications
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_recipient_id is null then
    raise exception 'INVALID_PUSH_RECIPIENT' using errcode = '22023';
  end if;

  return query
  select *
  from private.claim_notification_pushes_internal(p_limit, p_recipient_id);
end;
$$;

create or replace function public.complete_notification_push(
  p_notification_id uuid,
  p_claim_token uuid,
  p_status text,
  p_error text default null
)
returns public.notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  worker_role text := coalesce((select auth.jwt() ->> 'role'), '');
  notification_row public.notifications;
begin
  if worker_role <> 'service_role' then
    raise exception 'PUSH_WORKER_PERMISSION_REQUIRED' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('sent', 'skipped', 'failed') then
    raise exception 'INVALID_PUSH_COMPLETION_STATUS' using errcode = '22023';
  end if;

  select *
  into notification_row
  from public.notifications
  where id = p_notification_id
    and push_status = 'sending'
    and push_claim_token = p_claim_token
  for update;

  if not found then
    raise exception 'PUSH_CLAIM_NOT_FOUND' using errcode = 'P0002';
  end if;

  if p_status = 'sent' then
    update public.notifications
    set
      push_status = 'sent',
      push_sent_at = now(),
      push_claim_token = null,
      push_last_error = null
    where id = notification_row.id
    returning * into notification_row;
  elsif p_status = 'skipped' then
    update public.notifications
    set
      push_status = 'skipped',
      push_sent_at = null,
      push_claim_token = null,
      push_last_error = null
    where id = notification_row.id
    returning * into notification_row;
  else
    update public.notifications
    set
      push_status = case
        when notification_row.push_attempts >= 5 then 'failed'
        else 'pending'
      end,
      push_sent_at = null,
      push_claim_token = null,
      push_last_error = left(
        coalesce(nullif(btrim(p_error), ''), 'Échec d’envoi push.'),
        1000
      )
    where id = notification_row.id
    returning * into notification_row;
  end if;

  return notification_row;
end;
$$;

revoke all on function public.claim_notification_pushes(integer)
  from public, anon, authenticated;
grant execute on function public.claim_notification_pushes(integer)
  to service_role;

revoke all on function public.claim_notification_pushes_for_recipient(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.claim_notification_pushes_for_recipient(uuid, integer)
  to service_role;

revoke all on function public.complete_notification_push(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.complete_notification_push(uuid, uuid, text, text)
  to service_role;

-- Notify clients in-app and by transactional email when an administrator
-- credits their account via branch_manager_adjust_balance.

alter table public.transactional_email_outbox
  drop constraint if exists transactional_email_outbox_entity_type_check,
  drop constraint if exists transactional_email_outbox_template_key_check;

alter table public.transactional_email_outbox
  add constraint transactional_email_outbox_entity_type_check
  check (entity_type in ('transfer', 'loan', 'kyc', 'account')),
  add constraint transactional_email_outbox_template_key_check
  check (
    template_key in (
      'transfer_submitted',
      'transfer_check_validated',
      'transfer_approved',
      'transfer_completed',
      'transfer_rejected',
      'transfer_failed',
      'loan_submitted',
      'loan_approved',
      'loan_disbursed',
      'loan_rejected',
      'loan_failed',
      'kyc_submitted',
      'kyc_information_requested',
      'kyc_resubmitted',
      'kyc_approved',
      'kyc_rejected',
      'account_credited'
    )
  );

alter table public.notifications
  drop constraint if exists notifications_message_key_check;

alter table public.notifications
  add constraint notifications_message_key_check
  check (
    message_key in (
      'generic_info',
      'transfer_submitted', 'transfer_approved', 'transfer_completed', 'transfer_rejected', 'transfer_failed',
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
    'transfer_submitted', 'transfer_approved', 'transfer_completed', 'transfer_rejected', 'transfer_failed',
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

create or replace function public.branch_manager_adjust_balance(
  p_account_id uuid,
  p_target_amount_minor bigint,
  p_value_date timestamptz,
  p_reason text,
  p_idempotency_key uuid
)
returns public.financial_positions
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := private.ensure_branch_manager();
  position_row public.financial_positions;
  existing_entry public.financial_ledger_entries;
  normalized_reference text :=
    'ADJ-' || upper(replace(p_idempotency_key::text, '-', ''));
  normalized_reason text := nullif(trim(coalesce(p_reason, '')), '');
  delta_minor bigint;
  next_sequence bigint;
  recipient_email text;
begin
  if p_idempotency_key is null then
    raise exception 'ADJUSTMENT_IDEMPOTENCY_KEY_REQUIRED'
      using errcode = '22023';
  end if;

  select *
  into existing_entry
  from public.financial_ledger_entries
  where entry_key = 'adjustment:' || p_idempotency_key::text;

  if found then
    if existing_entry.account_id <> p_account_id
       or existing_entry.balance_after_minor <> p_target_amount_minor
       or existing_entry.description <> normalized_reason then
      raise exception 'ADJUSTMENT_IDEMPOTENCY_PAYLOAD_MISMATCH'
        using errcode = '22023';
    end if;

    select *
    into position_row
    from public.financial_positions
    where id = p_account_id;

    return position_row;
  end if;

  if p_target_amount_minor < 0
     or p_target_amount_minor > 1000000000000000
     or p_value_date is null
     or normalized_reason is null then
    raise exception 'INVALID_BALANCE_ADJUSTMENT' using errcode = '22023';
  end if;

  select *
  into position_row
  from public.financial_positions
  where id = p_account_id
  for update;

  if not found then
    raise exception 'POSITION_NOT_FOUND' using errcode = 'P0002';
  end if;

  if position_row.account_status <> 'active' then
    raise exception 'ACCOUNT_NOT_ACTIVE' using errcode = '55000';
  end if;

  if p_target_amount_minor < position_row.reserved_minor then
    raise exception 'ADJUSTMENT_CONFLICTS_WITH_RESERVATIONS'
      using errcode = '22003';
  end if;

  delta_minor := p_target_amount_minor - position_row.amount_minor;

  if delta_minor = 0 then
    raise exception 'ADJUSTMENT_DELTA_REQUIRED' using errcode = '22023';
  end if;

  select coalesce(max(sequence_no), 0) + 1
  into next_sequence
  from public.financial_ledger_entries
  where account_id = p_account_id;

  insert into public.financial_ledger_entries (
    account_id,
    owner_id,
    sequence_no,
    entry_key,
    entry_kind,
    amount_minor,
    currency,
    balance_before_minor,
    balance_after_minor,
    value_date,
    internal_reference,
    booked_by,
    description,
    metadata
  )
  values (
    position_row.id,
    position_row.owner_id,
    next_sequence,
    'adjustment:' || p_idempotency_key::text,
    'manual_adjustment',
    delta_minor,
    position_row.currency,
    position_row.amount_minor,
    p_target_amount_minor,
    p_value_date,
    normalized_reference,
    caller_id,
    normalized_reason,
    jsonb_build_object('idempotency_key', p_idempotency_key)
  );

  update public.financial_positions
  set
    amount_minor = p_target_amount_minor,
    position_kind = 'internally_reconciled',
    as_of = p_value_date
  where id = p_account_id
  returning * into position_row;

  insert into public.audit_events (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    caller_id,
    'branch_manager_adjust_balance',
    'financial_position',
    p_account_id,
    jsonb_build_object(
      'delta_minor', delta_minor,
      'target_amount_minor', p_target_amount_minor,
      'as_of', p_value_date,
      'internal_reference', normalized_reference,
      'reason', normalized_reason
    )
  );

  if delta_minor > 0 then
    insert into public.notifications (
      recipient_id,
      title,
      message,
      notification_type,
      message_key,
      message_params,
      action_path
    )
    values (
      position_row.owner_id,
      'Compte crédité',
      'Votre compte a été crédité.',
      'success',
      'account_credited',
      jsonb_build_object(
        'amountMinor', delta_minor,
        'balanceAfterMinor', p_target_amount_minor,
        'currency', position_row.currency,
        'reference', normalized_reference
      ),
      '/myaccount'
    );

    select profile.email
    into recipient_email
    from public.profiles as profile
    where profile.user_id = position_row.owner_id
      and profile.access_status = 'active';

    if recipient_email is not null then
      insert into public.transactional_email_outbox (
        event_key,
        recipient_id,
        recipient_email,
        template_key,
        entity_type,
        entity_id,
        payload
      )
      values (
        'adjustment:' || p_idempotency_key::text || ':account_credited',
        position_row.owner_id,
        recipient_email,
        'account_credited',
        'account',
        position_row.id,
        jsonb_build_object(
          'amountMinor', delta_minor,
          'balanceAfterMinor', p_target_amount_minor,
          'currency', position_row.currency,
          'reference', normalized_reference
        )
      )
      on conflict (event_key) do nothing;
    end if;
  end if;

  return position_row;
end;
$$;

revoke all on function public.branch_manager_adjust_balance(
  uuid, bigint, timestamptz, text, uuid
) from public, anon;
grant execute on function public.branch_manager_adjust_balance(
  uuid, bigint, timestamptz, text, uuid
) to authenticated, service_role;

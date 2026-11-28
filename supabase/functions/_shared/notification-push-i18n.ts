export type ClientPushLanguage = "fr" | "en" | "de" | "es" | "it" | "nl";

export const CLIENT_PUSH_FALLBACK_LANGUAGE: ClientPushLanguage = "fr";

const LANGUAGE_LOCALES: Record<ClientPushLanguage, string> = {
  fr: "fr-FR",
  en: "en-US",
  de: "de-DE",
  es: "es-ES",
  it: "it-IT",
  nl: "nl-NL",
};

interface PushCopyEntry {
  title: string;
  body: string;
}

const PUSH_COPY: Record<ClientPushLanguage, Record<string, PushCopyEntry>> = {
  fr: {
    generic_info: {
      title: "Information concernant votre espace",
      body: "Une mise à jour est disponible dans votre espace sécurisé.",
    },
    transfer_submitted: {
      title: "Virement enregistré",
      body: "Votre demande de virement a été enregistrée pour vérification.",
    },
    transfer_check_validated: {
      title: "Contrôle de virement validé",
      body: "Une étape de validation de votre virement a été confirmée.",
    },
    transfer_approved: {
      title: "Virement approuvé",
      body: "Votre virement est approuvé. Exécution en cours.",
    },
    transfer_completed: {
      title: "Virement exécuté",
      body: "Votre virement a été effectué avec succès.",
    },
    transfer_rejected: {
      title: "Virement refusé",
      body: "Votre demande de virement n’a pas été acceptée.",
    },
    transfer_failed: {
      title: "Virement non exécuté",
      body: "Votre virement n’a pas pu être exécuté. Consultez son suivi.",
    },
    loan_submitted: {
      title: "Demande de prêt enregistrée",
      body: "Votre demande de prêt a été transmise pour analyse.",
    },
    loan_approved: {
      title: "Prêt approuvé",
      body: "Votre demande de prêt a été approuvée.",
    },
    loan_disbursed: {
      title: "Prêt versé",
      body: "Les fonds de votre prêt ont été crédités sur votre compte.",
    },
    loan_rejected: {
      title: "Demande de prêt refusée",
      body: "Votre demande de prêt n’a pas été acceptée.",
    },
    loan_failed: {
      title: "Versement du prêt interrompu",
      body: "Le versement de votre prêt n’a pas pu être finalisé.",
    },
    kyc_submitted: {
      title: "Dossier d’identité transmis",
      body: "Votre dossier d’identité a été transmis pour vérification.",
    },
    kyc_information_requested: {
      title: "Informations complémentaires requises",
      body: "Des éléments complémentaires sont nécessaires pour vérifier votre identité.",
    },
    kyc_resubmitted: {
      title: "Corrections transmises",
      body: "Vos corrections ont été transmises pour vérification.",
    },
    kyc_approved: {
      title: "Identité vérifiée",
      body: "La vérification de votre identité est terminée.",
    },
    kyc_rejected: {
      title: "Vérification d’identité non aboutie",
      body: "Votre dossier d’identité n’a pas pu être validé.",
    },
    document_available: {
      title: "Nouveau document disponible",
      body: "Un nouveau document officiel est disponible dans votre espace.",
    },
    account_credited: {
      title: "Compte crédité",
      body: "Votre compte {bankName} a été crédité.",
    },
  },
  en: {
    generic_info: {
      title: "Account information",
      body: "An update is available in your secure area.",
    },
    transfer_submitted: {
      title: "Transfer recorded",
      body: "Your transfer request has been recorded for verification.",
    },
    transfer_check_validated: {
      title: "Transfer check validated",
      body: "A verification step for your transfer has been approved.",
    },
    transfer_approved: {
      title: "Transfer approved",
      body: "Your transfer is approved. Execution in progress.",
    },
    transfer_completed: {
      title: "Transfer executed",
      body: "Your transfer was completed successfully.",
    },
    transfer_rejected: {
      title: "Transfer rejected",
      body: "Your transfer request was not approved.",
    },
    transfer_failed: {
      title: "Transfer not completed",
      body: "Your transfer could not be completed. Please review its status.",
    },
    loan_submitted: {
      title: "Loan application submitted",
      body: "Your loan application has been submitted for review.",
    },
    loan_approved: {
      title: "Loan approved",
      body: "Your loan application has been approved.",
    },
    loan_disbursed: {
      title: "Loan disbursed",
      body: "Your loan funds have been credited to your account.",
    },
    loan_rejected: {
      title: "Loan application declined",
      body: "Your loan application was not approved.",
    },
    loan_failed: {
      title: "Loan disbursement interrupted",
      body: "Your loan could not be disbursed. Please review its status.",
    },
    kyc_submitted: {
      title: "Identity file submitted",
      body: "Your identity file has been submitted for verification.",
    },
    kyc_information_requested: {
      title: "Additional information required",
      body: "Additional items are required to verify your identity.",
    },
    kyc_resubmitted: {
      title: "Corrections submitted",
      body: "Your corrections have been submitted for verification.",
    },
    kyc_approved: {
      title: "Identity verified",
      body: "Your identity verification is complete.",
    },
    kyc_rejected: {
      title: "Identity verification unsuccessful",
      body: "Your identity file could not be approved.",
    },
    document_available: {
      title: "New document available",
      body: "A new official document is available in your account.",
    },
    account_credited: {
      title: "Account credited",
      body: "Your {bankName} account has been credited.",
    },
  },
  de: {
    generic_info: {
      title: "Information zu Ihrem Konto",
      body: "In Ihrem sicheren Bereich ist eine Aktualisierung verfügbar.",
    },
    transfer_submitted: {
      title: "Überweisung erfasst",
      body: "Ihr Überweisungsauftrag wurde zur Prüfung erfasst.",
    },
    transfer_check_validated: {
      title: "Überweisungsprüfung bestätigt",
      body: "Ein Prüfschritt Ihrer Überweisung wurde bestätigt.",
    },
    transfer_approved: {
      title: "Überweisung genehmigt",
      body: "Ihre Überweisung ist genehmigt. Ausführung läuft.",
    },
    transfer_completed: {
      title: "Überweisung ausgeführt",
      body: "Ihre Überweisung wurde erfolgreich ausgeführt.",
    },
    transfer_rejected: {
      title: "Überweisung abgelehnt",
      body: "Ihr Überweisungsauftrag wurde abgelehnt.",
    },
    transfer_failed: {
      title: "Überweisung nicht ausgeführt",
      body: "Ihre Überweisung konnte nicht ausgeführt werden. Bitte prüfen Sie den Status.",
    },
    loan_submitted: {
      title: "Kreditantrag eingereicht",
      body: "Ihr Kreditantrag wurde zur Prüfung eingereicht.",
    },
    loan_approved: {
      title: "Kredit genehmigt",
      body: "Ihr Kreditantrag wurde genehmigt.",
    },
    loan_disbursed: {
      title: "Kredit ausgezahlt",
      body: "Der Kreditbetrag wurde Ihrem Konto gutgeschrieben.",
    },
    loan_rejected: {
      title: "Kreditantrag abgelehnt",
      body: "Ihr Kreditantrag wurde nicht genehmigt.",
    },
    loan_failed: {
      title: "Kreditauszahlung unterbrochen",
      body: "Ihr Kredit konnte nicht ausgezahlt werden. Bitte prüfen Sie den Status.",
    },
    kyc_submitted: {
      title: "Identitätsunterlagen eingereicht",
      body: "Ihre Identitätsunterlagen wurden zur Prüfung eingereicht.",
    },
    kyc_information_requested: {
      title: "Zusätzliche Angaben erforderlich",
      body: "Für die Identitätsprüfung sind weitere Angaben erforderlich.",
    },
    kyc_resubmitted: {
      title: "Korrekturen eingereicht",
      body: "Ihre Korrekturen wurden zur Prüfung eingereicht.",
    },
    kyc_approved: {
      title: "Identität bestätigt",
      body: "Ihre Identitätsprüfung ist abgeschlossen.",
    },
    kyc_rejected: {
      title: "Identitätsprüfung nicht erfolgreich",
      body: "Ihre Identitätsunterlagen konnten nicht genehmigt werden.",
    },
    document_available: {
      title: "Neues Dokument verfügbar",
      body: "In Ihrem Konto ist ein neues offizielles Dokument verfügbar.",
    },
    account_credited: {
      title: "Konto gutgeschrieben",
      body: "Ihrem {bankName}-Konto wurde ein Betrag gutgeschrieben.",
    },
  },
  es: {
    generic_info: {
      title: "Información de su cuenta",
      body: "Hay una actualización disponible en su espacio seguro.",
    },
    transfer_submitted: {
      title: "Transferencia registrada",
      body: "Su solicitud de transferencia se ha registrado para su verificación.",
    },
    transfer_check_validated: {
      title: "Control de transferencia validado",
      body: "Se ha validado una etapa de verificación de su transferencia.",
    },
    transfer_approved: {
      title: "Transferencia aprobada",
      body: "Su transferencia está aprobada. Ejecución en curso.",
    },
    transfer_completed: {
      title: "Transferencia ejecutada",
      body: "Su transferencia se ha realizado con éxito.",
    },
    transfer_rejected: {
      title: "Transferencia rechazada",
      body: "Su solicitud de transferencia no ha sido aceptada.",
    },
    transfer_failed: {
      title: "Transferencia no ejecutada",
      body: "No se pudo ejecutar su transferencia. Consulte su estado.",
    },
    loan_submitted: {
      title: "Solicitud de préstamo enviada",
      body: "Su solicitud de préstamo se ha enviado para su evaluación.",
    },
    loan_approved: {
      title: "Préstamo aprobado",
      body: "Su solicitud de préstamo ha sido aprobada.",
    },
    loan_disbursed: {
      title: "Préstamo desembolsado",
      body: "Los fondos de su préstamo se han abonado en su cuenta.",
    },
    loan_rejected: {
      title: "Solicitud de préstamo rechazada",
      body: "Su solicitud de préstamo no ha sido aprobada.",
    },
    loan_failed: {
      title: "Desembolso del préstamo interrumpido",
      body: "No se pudo desembolsar su préstamo. Consulte su estado.",
    },
    kyc_submitted: {
      title: "Expediente de identidad enviado",
      body: "Su expediente de identidad se ha enviado para su verificación.",
    },
    kyc_information_requested: {
      title: "Información adicional requerida",
      body: "Se necesitan datos adicionales para verificar su identidad.",
    },
    kyc_resubmitted: {
      title: "Correcciones enviadas",
      body: "Sus correcciones se han enviado para su verificación.",
    },
    kyc_approved: {
      title: "Identidad verificada",
      body: "La verificación de su identidad ha finalizado.",
    },
    kyc_rejected: {
      title: "Verificación de identidad no completada",
      body: "No se pudo aprobar su expediente de identidad.",
    },
    document_available: {
      title: "Nuevo documento disponible",
      body: "Hay un nuevo documento oficial disponible en su cuenta.",
    },
    account_credited: {
      title: "Cuenta abonada",
      body: "Se ha abonado un importe en su cuenta {bankName}.",
    },
  },
  it: {
    generic_info: {
      title: "Informazioni sulla Sua area",
      body: "È disponibile un aggiornamento nella Sua area protetta.",
    },
    transfer_submitted: {
      title: "Bonifico registrato",
      body: "La Sua richiesta di bonifico è stata registrata per la verifica.",
    },
    transfer_check_validated: {
      title: "Controllo del bonifico convalidato",
      body: "Una fase di verifica del Suo bonifico è stata convalidata.",
    },
    transfer_approved: {
      title: "Bonifico approvato",
      body: "Il Suo bonifico è approvato. Esecuzione in corso.",
    },
    transfer_completed: {
      title: "Bonifico eseguito",
      body: "Il Suo bonifico è stato eseguito con successo.",
    },
    transfer_rejected: {
      title: "Bonifico rifiutato",
      body: "La Sua richiesta di bonifico non è stata accettata.",
    },
    transfer_failed: {
      title: "Bonifico non eseguito",
      body: "Non è stato possibile eseguire il Suo bonifico. Consulti il relativo stato.",
    },
    loan_submitted: {
      title: "Richiesta di prestito registrata",
      body: "La Sua richiesta di prestito è stata inviata per la valutazione.",
    },
    loan_approved: {
      title: "Prestito approvato",
      body: "La Sua richiesta di prestito è stata approvata.",
    },
    loan_disbursed: {
      title: "Prestito erogato",
      body: "I fondi del prestito sono stati accreditati sul Suo conto.",
    },
    loan_rejected: {
      title: "Richiesta di prestito rifiutata",
      body: "La Sua richiesta di prestito non è stata accettata.",
    },
    loan_failed: {
      title: "Erogazione del prestito interrotta",
      body: "Non è stato possibile completare l’erogazione del prestito. Consulti il relativo stato.",
    },
    kyc_submitted: {
      title: "Pratica d’identità inviata",
      body: "La Sua pratica d’identità è stata inviata per la verifica.",
    },
    kyc_information_requested: {
      title: "Informazioni aggiuntive richieste",
      body: "Sono necessari ulteriori elementi per verificare la Sua identità.",
    },
    kyc_resubmitted: {
      title: "Correzioni inviate",
      body: "Le Sue correzioni sono state inviate per la verifica.",
    },
    kyc_approved: {
      title: "Identità verificata",
      body: "La verifica della Sua identità è terminata.",
    },
    kyc_rejected: {
      title: "Verifica dell’identità non riuscita",
      body: "Non è stato possibile approvare la Sua pratica d’identità.",
    },
    document_available: {
      title: "Nuovo documento disponibile",
      body: "Un nuovo documento ufficiale è disponibile nella Sua area.",
    },
    account_credited: {
      title: "Conto accreditato",
      body: "Un importo è stato accreditato sul Suo conto {bankName}.",
    },
  },
  nl: {
    generic_info: {
      title: "Informatie over uw omgeving",
      body: "Er is een update beschikbaar in uw beveiligde omgeving.",
    },
    transfer_submitted: {
      title: "Overboeking geregistreerd",
      body: "Uw overboekingsverzoek is geregistreerd voor controle.",
    },
    transfer_check_validated: {
      title: "Overboekingscontrole goedgekeurd",
      body: "Een controlestap van uw overboeking is goedgekeurd.",
    },
    transfer_approved: {
      title: "Overboeking goedgekeurd",
      body: "Uw overboeking is goedgekeurd. Uitvoering in behandeling.",
    },
    transfer_completed: {
      title: "Overboeking uitgevoerd",
      body: "Uw overboeking is succesvol uitgevoerd.",
    },
    transfer_rejected: {
      title: "Overboeking geweigerd",
      body: "Uw overboekingsverzoek is niet geaccepteerd.",
    },
    transfer_failed: {
      title: "Overboeking niet uitgevoerd",
      body: "Uw overboeking kon niet worden uitgevoerd. Bekijk de status.",
    },
    loan_submitted: {
      title: "Leningaanvraag geregistreerd",
      body: "Uw leningaanvraag is ter beoordeling ingediend.",
    },
    loan_approved: {
      title: "Lening goedgekeurd",
      body: "Uw leningaanvraag is goedgekeurd.",
    },
    loan_disbursed: {
      title: "Lening uitbetaald",
      body: "De lening is op uw rekening gestort.",
    },
    loan_rejected: {
      title: "Leningaanvraag afgewezen",
      body: "Uw leningaanvraag is niet geaccepteerd.",
    },
    loan_failed: {
      title: "Uitbetaling van lening onderbroken",
      body: "De lening kon niet volledig worden uitbetaald. Bekijk de status.",
    },
    kyc_submitted: {
      title: "Identiteitsdossier ingediend",
      body: "Uw identiteitsdossier is ter controle ingediend.",
    },
    kyc_information_requested: {
      title: "Aanvullende informatie vereist",
      body: "Er zijn aanvullende gegevens nodig om uw identiteit te controleren.",
    },
    kyc_resubmitted: {
      title: "Correcties ingediend",
      body: "Uw correcties zijn ter controle ingediend.",
    },
    kyc_approved: {
      title: "Identiteit geverifieerd",
      body: "De controle van uw identiteit is afgerond.",
    },
    kyc_rejected: {
      title: "Identiteitscontrole niet geslaagd",
      body: "Uw identiteitsdossier kon niet worden goedgekeurd.",
    },
    document_available: {
      title: "Nieuw document beschikbaar",
      body: "Er is een nieuw officieel document beschikbaar in uw omgeving.",
    },
    account_credited: {
      title: "Rekening gecrediteerd",
      body: "Er is een bedrag bijgeschreven op uw {bankName}-rekening.",
    },
  },
};

export function resolveClientPushLanguage(value: unknown): ClientPushLanguage {
  const normalized = typeof value === "string"
    ? value.trim().toLowerCase().split(/[-_]/, 1)[0]
    : "";
  return Object.prototype.hasOwnProperty.call(PUSH_COPY, normalized)
    ? (normalized as ClientPushLanguage)
    : CLIENT_PUSH_FALLBACK_LANGUAGE;
}

function formatOptionalMinorCurrency(
  params: Record<string, unknown>,
  key: string,
  language: ClientPushLanguage,
): string | null {
  const raw = params[key];
  if (typeof raw !== "number" && (typeof raw !== "string" || !raw.trim())) {
    return null;
  }
  const numeric = Number(raw);
  if (!Number.isFinite(numeric)) return null;

  const rawCurrency = params.currency;
  const currency = typeof rawCurrency === "string" && rawCurrency.trim()
    ? rawCurrency.trim().toUpperCase()
    : "EUR";
  const exponent = currency === "XOF" || currency === "XAF" ? 0 : 2;
  const amount = numeric / 10 ** exponent;

  try {
    return new Intl.NumberFormat(LANGUAGE_LOCALES[language], {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    const formatted = new Intl.NumberFormat(LANGUAGE_LOCALES[language], {
      minimumFractionDigits: exponent,
      maximumFractionDigits: exponent,
    }).format(amount);
    return `${formatted} ${currency}`;
  }
}

function sanitizeActionPath(value: unknown): string {
  if (typeof value !== "string") return "/myaccount";
  const trimmed = value.trim();
  return trimmed.startsWith("/") && !trimmed.startsWith("//")
    ? trimmed
    : "/myaccount";
}

function substituteBankName(text: string, bankName: string): string {
  return text.replaceAll("{bankName}", bankName);
}

function formatAccountCreditedBody(
  formattedAmount: string,
  language: ClientPushLanguage,
  bankName: string,
): string {
  switch (language) {
    case "en":
      return `${formattedAmount} has been credited to your ${bankName} account.`;
    case "de":
      return `${formattedAmount} wurden Ihrem ${bankName}-Konto gutgeschrieben.`;
    case "es":
      return `Se han abonado ${formattedAmount} en su cuenta ${bankName}.`;
    case "it":
      return `${formattedAmount} sono stati accreditati sul Suo conto ${bankName}.`;
    case "nl":
      return `${formattedAmount} is bijgeschreven op uw ${bankName}-rekening.`;
    default:
      return `${formattedAmount} ont été crédités sur votre compte ${bankName}.`;
  }
}

function formatTransferSubmittedFeeBody(
  formattedFee: string,
  language: ClientPushLanguage,
): string {
  switch (language) {
    case "en":
      return `Your transfer is recorded. A fee of ${formattedFee} is required for internal dual review.`;
    case "de":
      return `Ihre Überweisung wurde erfasst. Eine Gebühr von ${formattedFee} ist für die doppelte interne Prüfung erforderlich.`;
    case "es":
      return `Su transferencia está registrada. Se requiere una comisión de ${formattedFee} para la doble validación interna.`;
    case "it":
      return `Il Suo bonifico è registrato. È richiesta una commissione di ${formattedFee} per la doppia convalida interna.`;
    case "nl":
      return `Uw overboeking is geregistreerd. Kosten van ${formattedFee} voor de dubbele interne validatie zijn vereist.`;
    default:
      return `Votre virement est enregistré. Frais de ${formattedFee} pour la double validation interne nécessaires.`;
  }
}

export interface ClientNotificationPushInput {
  id: string;
  messageKey: string;
  messageParams?: Record<string, unknown> | null;
  actionPath?: string | null;
  language?: unknown;
  bankName?: string | null;
}

export interface ClientNotificationPushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function formatClientNotificationPush(
  input: ClientNotificationPushInput,
): ClientNotificationPushPayload {
  const language = resolveClientPushLanguage(input.language);
  const bankName = input.bankName?.trim() || "Monalyz";
  const catalog = PUSH_COPY[language];
  const entry = Object.prototype.hasOwnProperty.call(catalog, input.messageKey)
    ? catalog[input.messageKey]
    : catalog.generic_info;
  const params = input.messageParams && typeof input.messageParams === "object"
    ? input.messageParams
    : {};

  let body = substituteBankName(entry.body, bankName);
  if (input.messageKey === "account_credited") {
    const formattedAmount = formatOptionalMinorCurrency(
      params,
      "amountMinor",
      language,
    );
    if (formattedAmount) {
      body = formatAccountCreditedBody(formattedAmount, language, bankName);
    }
  } else if (input.messageKey === "transfer_submitted") {
    const formattedFee = typeof params.fee === "string" && params.fee.trim()
      ? params.fee.trim()
      : formatOptionalMinorCurrency(
        params,
        "requiredFeeAmountMinor",
        language,
      );
    if (formattedFee) {
      body = formatTransferSubmittedFeeBody(formattedFee, language);
    }
  }

  return {
    title: substituteBankName(entry.title, bankName),
    body,
    url: sanitizeActionPath(input.actionPath),
    tag: `notification-${input.id}`,
  };
}

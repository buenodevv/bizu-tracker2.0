export const APP_NAME = "Bizu Tracker";
export const APP_AUTHOR = "Rodrigo Bueno";
export const APP_CONTACT_EMAIL = "buenodevv@gmail.com";

export const APP_CONTACT_SUBJECT = "Bizu Tracker — sugestões e críticas";

/**
 * Gera um link `mailto:` com assunto pré-preenchido para sugestões e críticas.
 * Centralizar aqui evita e-mails/subject duplicados ou divergentes pela UI.
 */
export function buildContactMailto(subject: string = APP_CONTACT_SUBJECT): string {
  return `mailto:${APP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

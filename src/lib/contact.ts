// The team's phone / WhatsApp (Nepal, +977). Used by the landing page and the program page.
export const PHONE = '9840172288';
export const PHONE_INTL = '+977 984-0172288';
/** Opens a WhatsApp chat with this number (app on phones, WhatsApp Web on desktop). */
export const WHATSAPP_URL = 'https://wa.me/9779840172288';
/** The same chat with the message already written. */
export const whatsappWith = (text: string) => `${WHATSAPP_URL}?text=${encodeURIComponent(text)}`;

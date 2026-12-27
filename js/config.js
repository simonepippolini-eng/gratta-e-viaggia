// Collegamento con Google. L'ID è pubblico per natura: vale solo per l'indirizzo del sito registrato nella console.
export const GOOGLE_CLIENT_ID = '405477349920-0uhfp49vju9itcagh17q3f4e72jfpamj.apps.googleusercontent.com';
// Facoltativo: indirizzo del piccolo servizio che rinnova il permesso da solo (vedi README). Vuoto = ogni tanto si riapre la finestra di Google.
export const SERVIZIO_RINNOVO = '';
// La pagina a cui Google rimanda quando il sito rinnova il permesso da solo. L'indirizzo intero va registrato nel client web, fra gli URI di reindirizzamento. Vuoto = non si usa.
// Da accendere con 'accesso.html' solo dopo averlo registrato: prima Google mostrerebbe un errore.
export const RITORNO_GOOGLE = '';

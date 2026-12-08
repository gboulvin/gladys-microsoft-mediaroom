// Discovery button of the Configuration screen: listen to the multicast NOTIFY
// messages for a few seconds and list the boxes that announced themselves.

import { listenNotify } from './mediaroom.js';

export const DISCOVER_WINDOW_MS = 15_000;

export async function discoverBoxes({ listen = listenNotify, windowMs = DISCOVER_WINDOW_MS } = {}) {
  const found = new Set();
  let failure = null;
  const stop = listen(
    (notify) => found.add(notify.host),
    (err) => {
      failure = err;
    },
  );
  await new Promise((resolve) => setTimeout(resolve, windowMs));
  stop();
  if (found.size > 0) {
    const list = [...found].join(', ');
    return {
      en: `Set-top boxes found: ${list}. Copy them into the "Set-top boxes" field.`,
      fr: `Décodeurs trouvés : ${list}. Copiez-les dans le champ « Décodeurs ».`,
      de: `Gefundene Set-Top-Boxen: ${list}. Tragen Sie sie in das Feld „Set-Top-Boxen“ ein.`,
      es: `Decodificadores encontrados: ${list}. Cópielos en el campo «Decodificadores».`,
    };
  }
  const reason = failure ? ` (${failure.message})` : '';
  return {
    en: `No set-top box found${reason}. Enter the addresses by hand.`,
    fr: `Aucun décodeur trouvé${reason}. Saisissez les adresses à la main.`,
    de: `Keine Set-Top-Box gefunden${reason}. Geben Sie die Adressen von Hand ein.`,
    es: `No se ha encontrado ningún decodificador${reason}. Introduzca las direcciones a mano.`,
  };
}

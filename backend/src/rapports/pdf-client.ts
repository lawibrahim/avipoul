/**
 * pdf-client.ts - appels au service PDF bornes et sans fuite de details.
 *
 * - timeout explicite (AbortSignal.timeout), y compris pendant la lecture du
 *   corps : erreur de delai mappee en 504 par le controleur ;
 * - lecture en streaming avec limite de taille reelle (pas d'arrayBuffer/text
 *   complet avant controle) ;
 * - Content-Length verifie s'il est present et valide ;
 * - MIME strict (egalite exacte hors parametres) et signature PDF ;
 * - flux annule et verrou libere proprement en cas d'erreur ;
 * - aucune reponse d'erreur du service externe n'est renvoyee au client.
 */

export const PDF_TIMEOUT_MS = 10_000;
export const PDF_MAX_PDF_BYTES = 20 * 1024 * 1024;
export const PDF_MAX_HTML_BYTES = 5 * 1024 * 1024;

/** Erreur generique : ne contient jamais de corps, statut ou trace externe. */
export class PdfServiceError extends Error {}

/** Delai depasse ou requete annulee : mappee en 504 par le controleur. */
export class PdfServiceTimeoutError extends PdfServiceError {}

function isAbortLike(error: unknown): boolean {
  return (
    error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
  );
}

/** MIME strict : `application/pdf; charset=binary` -> `application/pdf`. */
function mimeType(response: Response): string {
  const contentType = response.headers.get('content-type') ?? '';
  return (contentType.split(';', 1)[0] ?? '').trim().toLowerCase();
}

/** Libere le corps d'une reponse rejetee sans la lire (best-effort). */
async function discardBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // best-effort : ne doit jamais masquer l'erreur d'origine
  }
}

export async function postJsonToPdfService(
  baseUrl: string,
  route: string,
  payload: unknown,
  timeoutMs: number = PDF_TIMEOUT_MS,
): Promise<Response> {
  const url = new URL(route, baseUrl);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
  } catch (error) {
    if (isAbortLike(error)) {
      throw new PdfServiceTimeoutError('delai depasse');
    }
    throw new PdfServiceError('service indisponible');
  }
}

/**
 * Lit le corps en streaming en s'arretant des que `maxBytes` est depasse.
 * Le flux est annule (cancel) au-dela de la limite : la reponse complete
 * n'est jamais chargee en memoire. Un delai/annulation pendant la lecture
 * est remonte en PdfServiceTimeoutError.
 */
export async function readLimitedBody(response: Response, maxBytes: number): Promise<Buffer> {
  const declared = response.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared.trim()) && Number(declared) > maxBytes) {
    await discardBody(response);
    throw new PdfServiceError('reponse du service PDF trop volumineuse');
  }
  if (!response.body) {
    throw new PdfServiceError('reponse vide du service PDF');
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    for (;;) {
      let chunk: Awaited<ReturnType<typeof reader.read>>;
      try {
        chunk = await reader.read();
      } catch (error) {
        await reader.cancel().catch(() => undefined);
        if (isAbortLike(error)) {
          throw new PdfServiceTimeoutError('delai depasse pendant la lecture');
        }
        throw new PdfServiceError('lecture de la reponse PDF interrompue');
      }

      if (chunk.done) {
        break;
      }
      const value = chunk.value;
      if (value) {
        // Controle avant accumulation : jamais de depassement temporaire.
        if (value.byteLength > maxBytes || total + value.byteLength > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw new PdfServiceError('reponse du service PDF trop volumineuse');
        }
        total += value.byteLength;
        chunks.push(Buffer.from(value));
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // verrou deja libere ou flux annule : rien a faire
    }
  }

  if (total === 0) {
    throw new PdfServiceError('reponse vide du service PDF');
  }
  return Buffer.concat(chunks);
}

/** Lit un PDF valide et borne ; leve PdfServiceError sans detail externe. */
export async function readPdfResponse(response: Response): Promise<Buffer> {
  if (!response.ok) {
    await discardBody(response);
    throw new PdfServiceError(`statut ${response.status}`);
  }
  if (mimeType(response) !== 'application/pdf') {
    await discardBody(response);
    throw new PdfServiceError('type de reponse inattendu');
  }

  const buffer = await readLimitedBody(response, PDF_MAX_PDF_BYTES);
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new PdfServiceError('contenu PDF invalide');
  }
  return buffer;
}

/** Lit un rendu HTML valide et borne ; leve PdfServiceError sans detail externe. */
export async function readHtmlResponse(response: Response): Promise<string> {
  if (!response.ok) {
    await discardBody(response);
    throw new PdfServiceError(`statut ${response.status}`);
  }
  if (mimeType(response) !== 'text/html') {
    await discardBody(response);
    throw new PdfServiceError('type de reponse inattendu');
  }

  const buffer = await readLimitedBody(response, PDF_MAX_HTML_BYTES);
  const html = buffer.toString('utf8');
  if (html.length === 0) {
    throw new PdfServiceError('reponse HTML vide');
  }
  return html;
}

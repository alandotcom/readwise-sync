const READWISE_HOST = "read.readwise.io";

export function canonicalReadwiseUrl(id: string, url?: string | null): string {
  const fallback = `https://${READWISE_HOST}/read/${id}`;
  if (!url) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return fallback;
  }

  if (parsed.hostname === READWISE_HOST) {
    const match = parsed.pathname.match(/^\/(?:new\/)?read\/([^/]+)\/?$/);
    if (match) return `https://${READWISE_HOST}/read/${match[1]}`;
    return fallback;
  }

  if (parsed.hostname === "readwise.io") {
    const match = parsed.pathname.match(/^\/reader\/(?:document_raw|document|fd)\/([^/]+)\/?$/);
    if (match) return `https://${READWISE_HOST}/read/${match[1]}`;
  }

  return url;
}

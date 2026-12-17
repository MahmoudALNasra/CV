// /resume            -> the newest resume PDF in the CV repo, shown in the browser
// /resume?f=<path>   -> a specific resume PDF from the repo
// add &dl=1 to download instead of viewing
//
// Only PDFs inside a YYYY-MM-DD folder of this one repo are ever served.

const REPO = 'MahmoudALNasra/CV';
const BRANCH = 'main';
const RAW = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/`;
const REPO_URL = `https://github.com/${REPO}`;
const PATH_RE = /^\d{4}-\d{2}-\d{2}\/[A-Za-z0-9._ -]+\.pdf$/i;

function pickLatest(paths) {
  const found = paths.filter((p) => PATH_RE.test(p));
  found.sort((a, b) => (a.slice(0, 10) === b.slice(0, 10) ? a.localeCompare(b) : b.localeCompare(a)));
  return found[0] || null;
}

async function latestPath(request, ctx) {
  const cache = caches.default;
  const key = new Request(new URL('/__latest-resume-path', request.url).toString());
  const hit = await cache.match(key);
  if (hit) {
    const cached = await hit.text();
    if (PATH_RE.test(cached)) return cached;
  }

  let path = null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`, {
      headers: { 'User-Agent': 'portfolio-resume-link', Accept: 'application/vnd.github+json' },
    });
    if (res.ok) {
      const data = await res.json();
      path = pickLatest((data.tree || []).filter((n) => n.type === 'blob').map((n) => n.path));
    }
  } catch (_) { /* fall through */ }

  if (!path) {
    // GitHub's API limits anonymous requests; portfolio.json names the current file as a backup.
    try {
      const res = await fetch(`${RAW}portfolio.json`);
      if (res.ok) {
        const data = await res.json();
        const listed = data && data.resume && data.resume.path;
        if (typeof listed === 'string' && PATH_RE.test(listed)) path = listed;
      }
    } catch (_) { /* fall through */ }
  }

  if (path) {
    ctx.waitUntil(cache.put(key, new Response(path, { headers: { 'Cache-Control': 'public, max-age=600' } })));
  }
  return path;
}

export async function onRequest(ctx) {
  const { request } = ctx;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const url = new URL(request.url);
  let path = url.searchParams.get('f');
  if (path !== null && !PATH_RE.test(path)) return new Response('Not found', { status: 404 });
  if (path === null) path = await latestPath(request, ctx);
  if (!path) return Response.redirect(REPO_URL, 302);

  const upstream = await fetch(RAW + path.split('/').map(encodeURIComponent).join('/'));
  if (!upstream.ok) return Response.redirect(REPO_URL, 302);

  const filename = path.split('/').pop().replace(/[^A-Za-z0-9._-]/g, '_');
  const disposition = url.searchParams.get('dl') === '1' ? 'attachment' : 'inline';
  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

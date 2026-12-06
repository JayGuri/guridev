// Public facts about a project's GitHub repository, fetched on the server and
// cached for a day. Unauthenticated, so GitHub may rate-limit a build: then
// the page simply leaves the line out.
export async function repoFacts(href) {
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/#?]+)/.exec(href ?? '');
  if (!m) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}`, {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const r = await res.json();
    return { pushedAt: r.pushed_at, stars: r.stargazers_count, language: r.language };
  } catch {
    return null;
  }
}

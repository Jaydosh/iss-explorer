// The newest post on NASA's space station blog, read straight from its public feed.
const FEED = 'https://www.nasa.gov/blogs/spacestation/feed/';

export async function latestHeadline(feed = FEED) {
  const reply = await fetch(feed, { signal: AbortSignal.timeout(15000) });
  if (!reply.ok) throw new Error(`NASA's blog answered ${reply.status}`);
  const page = new DOMParser().parseFromString(await reply.text(), 'text/xml');
  const posts = [...page.querySelectorAll('item')].map((item) => ({
    title: item.querySelector('title')?.textContent.trim(),
    url: item.querySelector('link')?.textContent.trim(),
    date: new Date(item.querySelector('pubDate')?.textContent),
  })).filter((p) => p.title && /^https:\/\/www\.nasa\.gov\//.test(p.url) && !Number.isNaN(p.date.getTime()));
  return posts.sort((a, b) => b.date - a.date)[0] ?? null;
}

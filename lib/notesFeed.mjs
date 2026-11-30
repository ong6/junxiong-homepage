// Reads the notes site's RSS feed into note objects, newest first:
// { slug, title, description, date, url, tags }. Shared by the homepage
// (getStaticProps, revalidated hourly) and `npm run sync:notes`, which
// refreshes the committed fallback snapshot.
export const FEED = "https://notes.junxiong.dev/feed.xml";

const decode = (text) =>
	text
		.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
		.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
		.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, "&")
		.trim();

const field = (item, tag) => {
	const match = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
	return match ? decode(match[1]) : "";
};

export const parseFeed = (xml) =>
	[...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
		.map(([, item]) => {
			const url = field(item, "link");
			return {
				slug: url.replace(/\/$/, "").split("/").pop(),
				title: field(item, "title"),
				description: field(item, "description"),
				date: new Date(field(item, "pubDate")).toISOString().slice(0, 10),
				url,
				tags: [...item.matchAll(/<category>([\s\S]*?)<\/category>/g)].map(([, tag]) => decode(tag)),
			};
		})
		.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

// Throws on a slow, failed or empty feed so the caller can fall back.
export async function fetchNotes({ timeoutMs = 5000 } = {}) {
	const response = await fetch(FEED, { signal: AbortSignal.timeout(timeoutMs) });
	if (!response.ok) throw new Error(`${FEED} returned ${response.status}`);
	const notes = parseFeed(await response.text());
	if (notes.length === 0) throw new Error(`${FEED} has no items`);
	return notes;
}

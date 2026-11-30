// Refreshes lib/notes.snapshot.json from the notes site's RSS feed. The
// homepage's Recent writing reads the live feed (revalidated hourly) and only
// falls back to this snapshot; the snapshot also feeds the paired-note links,
// the site index and the notes count. Run after publishing: `npm run sync:notes`.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { fetchNotes } from "../lib/notesFeed.mjs";

const OUT = fileURLToPath(new URL("../lib/notes.snapshot.json", import.meta.url));

const notes = await fetchNotes({ timeoutMs: 30000 });
await writeFile(OUT, `${JSON.stringify(notes, null, "\t")}\n`);
console.log(`Wrote ${notes.length} notes to lib/notes.snapshot.json (newest: ${notes[0].date})`);

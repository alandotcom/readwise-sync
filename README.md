# readwise-sync

Syncs Readwise Reader articles to markdown files with highlights inlined as blockquotes.

## Setup

```sh
bun install
cp .env.example .env  # add your READWISE_API_KEY
```

## Usage

```sh
bun run start                    # sync articles (auto-detects local Reader app)
bun src/main.ts --dry-run        # preview without writing
bun src/main.ts --full           # full re-fetch
bun src/main.ts status           # show sync database stats
bun src/main.ts reset            # clear last_sync so the next run is full
```

Articles are always written to `~/Readwise`. That location is fixed — no flag, environment variable, or path argument can change it.

Each file's modified date is set to the day you saved the article, so sorting by date reflects the order things entered your reading queue.

If the Readwise Reader macOS app is installed, sync reads directly from its local database — instant, no API calls. Otherwise falls back to the Readwise API.

Only documents Readwise classifies as `article` are synced. Tweets, RSS items, newsletters, videos, PDFs, and epubs are skipped.

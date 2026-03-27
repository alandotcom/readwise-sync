# readwise-sync

Syncs Readwise Reader articles to markdown files with highlights inlined as blockquotes, then indexes them into [qmd](https://github.com/tobi/qmd) for search.

## Setup

```sh
bun install
cp .env.example .env  # add your READWISE_API_KEY
```

Requires [Homebrew SQLite](https://formulae.brew.sh/formula/sqlite) on macOS for qmd vector search:

```sh
brew install sqlite
```

## Usage

```sh
bun run start                    # sync articles (auto-detects local Reader app)
bun src/main.ts --dry-run        # preview without writing
bun src/main.ts --full           # full re-fetch
bun src/main.ts qmd status       # check qmd index health
bun src/main.ts qmd embed        # generate embeddings for search
```

If the Readwise Reader macOS app is installed, sync reads directly from its local database — instant, no API calls. Otherwise falls back to the Readwise API.

## Initial bulk embedding

For the first load with many documents, use the MLX-based GPU embedder:

```sh
uv run python -u scripts/initial-load/embed.py
```

Requires `HF_TOKEN` in `.env` for the gated embeddinggemma model.

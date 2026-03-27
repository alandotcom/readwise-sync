#!/usr/bin/env python3
"""Embed QMD documents using MLX-native embeddinggemma on Apple Silicon GPU."""

import sqlite3
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import mlx.core as mx
import sqlite_vec
from mlx_embeddings import load

MODEL_ID = "mlx-community/embeddinggemma-300m-4bit"
MODEL_TAG = "embeddinggemma"
BATCH_SIZE = 128
CHUNK_SIZE_CHARS = 3600
CHUNK_OVERLAP_CHARS = 540
DB_PATH = Path.home() / ".cache/qmd/index.sqlite"
DOC_PREFIX = "title: none | text: "


def open_db() -> sqlite3.Connection:
    db = sqlite3.connect(str(DB_PATH))
    db.execute("PRAGMA journal_mode = WAL")
    db.execute("PRAGMA busy_timeout = 5000")
    db.enable_load_extension(True)
    sqlite_vec.load(db)
    db.enable_load_extension(False)
    return db


def chunk_text(text: str) -> list[tuple[int, str]]:
    """Split text into overlapping chunks. Returns (pos, text) tuples."""
    if len(text) <= CHUNK_SIZE_CHARS:
        return [(0, text)]
    chunks = []
    pos = 0
    while pos < len(text):
        end = min(pos + CHUNK_SIZE_CHARS, len(text))
        chunks.append((pos, text[pos:end]))
        if end >= len(text):
            break
        pos = end - CHUNK_OVERLAP_CHARS
    return chunks


def pending_hashes(db: sqlite3.Connection) -> list[str]:
    """Get hashes of docs that need embedding."""
    rows = db.execute("""
        SELECT DISTINCT c.hash
        FROM content c
        JOIN documents d ON d.hash = c.hash AND d.active = 1
        WHERE c.hash NOT IN (SELECT DISTINCT hash FROM content_vectors)
    """).fetchall()
    return [r[0] for r in rows]


def get_doc(db: sqlite3.Connection, hash_: str) -> str | None:
    row = db.execute("SELECT doc FROM content WHERE hash = ?", (hash_,)).fetchone()
    return row[0] if row else None


def embed_batch(
    batch: list[tuple[str, int, int, str]],
    model,
    tokenizer,
    db: sqlite3.Connection,
) -> int:
    """Embed and store a batch. Returns number of chunks embedded."""
    texts = [c[3] for c in batch]
    encoded = tokenizer(texts, padding=True, truncation=True, return_tensors="mlx")
    output = model(encoded["input_ids"], encoded["attention_mask"])
    mx.eval(output.text_embeds)

    now = datetime.now(timezone.utc).isoformat()
    for j, (hash_, seq, pos, _) in enumerate(batch):
        vec = output.text_embeds[j].tolist()
        hash_seq = f"{hash_}_{seq}"
        blob = struct.pack(f"{len(vec)}f", *vec)
        db.execute(
            "INSERT OR REPLACE INTO content_vectors (hash, seq, pos, model, embedded_at) VALUES (?, ?, ?, ?, ?)",
            (hash_, seq, pos, MODEL_TAG, now),
        )
        db.execute(
            "INSERT OR REPLACE INTO vectors_vec (hash_seq, embedding) VALUES (?, ?)",
            (hash_seq, blob),
        )

    db.commit()
    return len(batch)


def main():
    force = "--force" in sys.argv

    if not DB_PATH.exists():
        print(f"QMD database not found at {DB_PATH}")
        sys.exit(1)

    db = open_db()

    if force:
        print("Clearing existing embeddings...")
        db.execute("DELETE FROM content_vectors")
        db.execute("DELETE FROM vectors_vec")
        db.commit()

    hashes = pending_hashes(db)
    if not hashes:
        print("All documents already embedded.")
        db.close()
        return

    print(f"Loading model {MODEL_ID}...")
    model, tokenizer = load(MODEL_ID)
    print(f"Embedding {len(hashes)} documents...")

    embedded = 0
    errors = 0
    start = time.time()
    batch: list[tuple[str, int, int, str]] = []

    for i, hash_ in enumerate(hashes):
        doc = get_doc(db, hash_)
        if not doc:
            continue

        for seq, (pos, text) in enumerate(chunk_text(doc)):
            batch.append((hash_, seq, pos, DOC_PREFIX + text))

            if len(batch) >= BATCH_SIZE:
                try:
                    embedded += embed_batch(batch, model, tokenizer, db)
                except Exception as e:
                    print(f"  Error at doc {hash_[:12]}: {e}")
                    errors += len(batch)
                batch = []

        if (i + 1) % 100 == 0:
            elapsed = time.time() - start
            rate = embedded / elapsed if elapsed > 0 else 0
            remaining = (len(hashes) - i - 1) / ((i + 1) / elapsed) if elapsed > 0 else 0
            print(
                f"  {i + 1}/{len(hashes)} docs, {embedded} chunks [{elapsed:.0f}s, {rate:.0f}/s, ~{remaining / 60:.0f}m left]"
            )

    if batch:
        try:
            embedded += embed_batch(batch, model, tokenizer, db)
        except Exception as e:
            print(f"  Error: {e}")
            errors += len(batch)

    elapsed = time.time() - start
    print(f"Done: {embedded} chunks across {len(hashes)} docs in {elapsed:.1f}s")
    if errors:
        print(f"  Errors: {errors}")

    db.close()


if __name__ == "__main__":
    main()

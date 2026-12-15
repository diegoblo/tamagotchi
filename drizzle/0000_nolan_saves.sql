CREATE TABLE nolan_saves (
  code_hash TEXT PRIMARY KEY NOT NULL,
  save_json TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);

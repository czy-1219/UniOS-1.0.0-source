import type Database from "better-sqlite3";

export function initializeFts(sqlite: Database.Database) {
  sqlite.transaction(() => {
    sqlite.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_notes_fts USING fts5(note_id UNINDEXED, title, content_md);
      CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_notes_trigram USING fts5(note_id UNINDEXED, title, content_md, tokenize='trigram');
    `);
    for (const table of ["knowledge_notes_fts", "knowledge_notes_trigram"]) {
      const exists = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name=?").get(table + "_insert");
      if (exists) continue;
      sqlite.exec(`
        DELETE FROM ${table};
        INSERT INTO ${table} SELECT id, title, content_md FROM knowledge_notes;
        CREATE TRIGGER ${table}_insert AFTER INSERT ON knowledge_notes BEGIN
          INSERT INTO ${table} VALUES (new.id, new.title, new.content_md);
        END;
        CREATE TRIGGER ${table}_update AFTER UPDATE ON knowledge_notes BEGIN
          DELETE FROM ${table} WHERE note_id = old.id;
          INSERT INTO ${table} VALUES (new.id, new.title, new.content_md);
        END;
        CREATE TRIGGER ${table}_delete AFTER DELETE ON knowledge_notes BEGIN
          DELETE FROM ${table} WHERE note_id = old.id;
        END;
      `);
    }
  }).immediate();
}

export function searchNotes(sqlite: Database.Database, query: string) {
  const phrase = '"' + query.replaceAll('"', '""') + '"';
  const rows = sqlite.prepare("SELECT note_id FROM knowledge_notes_fts WHERE knowledge_notes_fts MATCH ? UNION SELECT note_id FROM knowledge_notes_trigram WHERE knowledge_notes_trigram MATCH ?").all(phrase, phrase) as { note_id: string }[];
  if ([...query].length < 3) {
    rows.push(...sqlite.prepare("SELECT id AS note_id FROM knowledge_notes WHERE instr(lower(title), lower(?)) OR instr(lower(content_md), lower(?))").all(query, query) as { note_id: string }[]);
  }
  return new Set(rows.map(row => row.note_id));
}

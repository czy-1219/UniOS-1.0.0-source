CREATE TABLE `note_edits` (
	`note_id` text NOT NULL,
	`edited_at` text NOT NULL,
	PRIMARY KEY(`edited_at`, `note_id`),
	FOREIGN KEY (`note_id`) REFERENCES `knowledge_notes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TRIGGER remember_note_edit AFTER UPDATE OF updated_at ON knowledge_notes
WHEN OLD.updated_at <> NEW.updated_at AND OLD.updated_at <> OLD.created_at
BEGIN
  INSERT OR IGNORE INTO note_edits (note_id, edited_at)
  VALUES (OLD.id, strftime('%Y-%m-%dT%H:%M:%fZ', OLD.updated_at));
END;

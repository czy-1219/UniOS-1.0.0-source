ALTER TABLE `knowledge_notes` ADD `pdf_artifact_id` text REFERENCES artifacts(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `weekly_reviews` ADD `next_steps_json` text;

ALTER TABLE `inbox_items` ADD `converted_task_id` text REFERENCES tasks(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `description` text;
--> statement-breakpoint
UPDATE projects
SET last_activity_at = (SELECT MAX(n.updated_at) FROM knowledge_notes n WHERE n.project_id = projects.id)
WHERE EXISTS (SELECT 1 FROM knowledge_notes n WHERE n.project_id = projects.id
  AND julianday(n.updated_at) > julianday(COALESCE(projects.last_activity_at, projects.created_at)));

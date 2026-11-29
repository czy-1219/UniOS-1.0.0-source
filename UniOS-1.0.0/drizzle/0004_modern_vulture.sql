CREATE TABLE `skill_milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`skill_id` text,
	`title` text NOT NULL,
	`criteria` text,
	`status` text DEFAULT 'planned' NOT NULL,
	`task_id` text,
	`note_id` text,
	`commit_sha` text,
	`achieved_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`skill_id`) REFERENCES `skills`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`note_id`) REFERENCES `knowledge_notes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`commit_sha`) REFERENCES `github_commits`(`sha`) ON UPDATE no action ON DELETE set null
);

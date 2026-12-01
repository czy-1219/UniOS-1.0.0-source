CREATE TABLE `experiences` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`event_date` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`role` text NOT NULL,
	`career` integer NOT NULL,
	`evidence_json` text NOT NULL,
	`revision` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);

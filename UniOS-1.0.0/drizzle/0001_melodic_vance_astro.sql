ALTER TABLE `github_commits` ADD `hash` text NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE `github_commits` SET `hash` = `sha` WHERE `hash` = '';

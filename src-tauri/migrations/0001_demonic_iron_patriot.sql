CREATE TABLE `subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `units` ADD `subject_id` text NOT NULL REFERENCES subjects(id);
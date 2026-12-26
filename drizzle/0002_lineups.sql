CREATE TABLE `lineup_shows` (
	`lineup_id` text NOT NULL,
	`show_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`lineup_id`, `show_id`),
	FOREIGN KEY (`lineup_id`) REFERENCES `lineups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`show_id`) REFERENCES `shows`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lineup_shows_order_idx` ON `lineup_shows` (`lineup_id`,`position`);--> statement-breakpoint
CREATE INDEX `lineup_shows_show_idx` ON `lineup_shows` (`show_id`);--> statement-breakpoint
CREATE TABLE `lineup_slots` (
	`id` text PRIMARY KEY NOT NULL,
	`lineup_id` text NOT NULL,
	`days` integer NOT NULL,
	`start_minute` integer NOT NULL,
	`end_minute` integer NOT NULL,
	FOREIGN KEY (`lineup_id`) REFERENCES `lineups`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lineup_slots_lineup_idx` ON `lineup_slots` (`lineup_id`);--> statement-breakpoint
CREATE TABLE `lineups` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`position` integer NOT NULL,
	`show_on_home` integer DEFAULT true NOT NULL
);

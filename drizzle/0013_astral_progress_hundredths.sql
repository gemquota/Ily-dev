ALTER TABLE astral_journey ADD COLUMN progress_hundredths INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
UPDATE astral_journey SET progress_hundredths = step * 100;

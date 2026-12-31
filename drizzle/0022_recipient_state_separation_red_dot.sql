UPDATE progress SET beat = 0, discovered = '[]', fragments = '[]', finale = 0, growth = 0, approach_step = 0 WHERE id = 1;
--> statement-breakpoint
DELETE FROM astral_journey WHERE id = 1;
--> statement-breakpoint
DELETE FROM house_journey WHERE id = 1;
--> statement-breakpoint
DELETE FROM answers;
--> statement-breakpoint
DELETE FROM coupons;
--> statement-breakpoint
DELETE FROM grown;
--> statement-breakpoint
UPDATE upgrade_state SET balance = 0, credit_hundredths = 0, lifetime_earned = 0, lifetime_credit_hundredths = 0, tiers = '{}', prism_unlocked = 0 WHERE id = 1;
--> statement-breakpoint
DELETE FROM progress WHERE id = 2;
--> statement-breakpoint
DELETE FROM astral_journey WHERE id = 2;
--> statement-breakpoint
DELETE FROM house_journey WHERE id = 2;
--> statement-breakpoint
DELETE FROM upgrade_state WHERE id = 2;

-- Closed sets for values the application writes. Existing rows are validated in place and are not rewritten.
-- messages.from is already limited to ('me', 'rabbit') by messages_from_check in 202610170001_initial.
-- If this migration fails, inspect outliers and fix them explicitly before retrying:
--   SELECT "level", count(*) FROM "safety_events" WHERE "level" IS DISTINCT FROM 'high-risk' GROUP BY 1;
--   SELECT "action", count(*) FROM "safety_events" WHERE "action" IS DISTINCT FROM 'blocked' GROUP BY 1;
--
-- Rollback (run manually; do not execute as part of this migration):
--   ALTER TABLE "safety_events" DROP CONSTRAINT IF EXISTS "safety_events_level_check";
--   ALTER TABLE "safety_events" DROP CONSTRAINT IF EXISTS "safety_events_action_check";

ALTER TABLE "safety_events" ADD CONSTRAINT "safety_events_level_check" CHECK ("level" IN ('high-risk'));
ALTER TABLE "safety_events" ADD CONSTRAINT "safety_events_action_check" CHECK ("action" IN ('blocked'));

INSERT INTO "user" ("id", "name", "email", "email_verified", "created_at", "updated_at")
VALUES ('demo-user', 'Demo User', 'demo@thedailymi.com', true, now(), now())
ON CONFLICT ("email") DO NOTHING;
--> statement-breakpoint
INSERT INTO "account" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
SELECT 'demo-credential', u."id", 'credential', u."id", 'ea7592b0ad52ffb6f4704e4e9f36bdff:c7e49cb04eaeb8390b3e7cfcefb57504221d828365fd66b6031bfa50bcb2a9bd3240de57484fbe67fec959f8033e54567d86b4f9a67e7554e8f760591bdc26d3', now(), now()
FROM "user" u
WHERE u."email" = 'demo@thedailymi.com'
ON CONFLICT ("id") DO NOTHING;

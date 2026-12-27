ALTER TABLE "app_settings" ALTER COLUMN "default_currency" SET DEFAULT 'LKR';
UPDATE "app_settings" SET "default_currency" = 'LKR' WHERE "id" = 'default';
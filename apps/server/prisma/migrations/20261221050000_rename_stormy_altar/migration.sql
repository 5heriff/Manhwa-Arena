-- Rename legacy arena theme ID theme_rainy_rooftop -> theme_stormy_altar
UPDATE "User"
SET "arenaThemeId" = 'theme_stormy_altar'
WHERE "arenaThemeId" = 'theme_rainy_rooftop';

DELETE FROM "UserCosmetic" AS old_row
USING "UserCosmetic" AS new_row
WHERE old_row."userId" = new_row."userId"
  AND old_row."cosmeticId" = 'theme_rainy_rooftop'
  AND new_row."cosmeticId" = 'theme_stormy_altar';

UPDATE "UserCosmetic"
SET "cosmeticId" = 'theme_stormy_altar'
WHERE "cosmeticId" = 'theme_rainy_rooftop';

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `accessToken` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Order_accessToken_key` ON `Order`(`accessToken`);


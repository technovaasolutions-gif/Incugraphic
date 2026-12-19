-- CreateTable
CREATE TABLE `RateBucket` (
    `bucketKey` VARCHAR(191) NOT NULL,
    `windowStart` BIGINT NOT NULL,
    `hits` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `RateBucket_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`bucketKey`, `windowStart`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


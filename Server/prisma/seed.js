import { prisma } from "../src/config/db.js";

const roleNames = ["OWNER", "ADMIN", "BUYER", "SELLER", "SITE_ADMIN", "SUPPORT_TEAM"];

const main = async () => {
    for (const name of roleNames) {
        await prisma.role.upsert({
            where: { name },
            update: {},
            create: { name },
        });
    }

    console.log("Roles seeded successfully.");
};

main()
    .catch((error) => {
        console.error("Role seed failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

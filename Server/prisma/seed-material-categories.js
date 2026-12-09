import { prisma } from "../src/config/db.js";

const ensureCategory = async (tx, name, {
    description = null,
    parentCategoryId = null,
    eligibility = "ALLOWED",
    isActive = true,
} = {}) => {
    const existing = await tx.materialCategory.findFirst({
        where: {
            name: { equals: name, mode: "insensitive" },
            parentCategoryId,
        },
        select: { id: true },
    });
    if (existing) return existing;

    return tx.materialCategory.create({
        data: { name, description, parentCategoryId, eligibility, isActive },
        select: { id: true },
    });
};

const main = async () => {
    const createdCount = await prisma.$transaction(async (tx) => {
        const before = await tx.materialCategory.count();
        const roots = {};

        for (const [name, description] of [
            ["Metals", "Scrap and industrial metals"],
            ["Plastics", "Recyclable plastics and polymers"],
            ["Paper & Cardboard", "Paper, cardboard, and pulp materials"],
            ["Glass", "Recyclable glass materials"],
            ["Leather", "Leather scraps and hides"],
            ["Wood", "Timber, pallets, and wood waste"],
            ["Industrial Equipment", "Reusable industrial machinery and parts"],
            ["Others", "Other allowed recyclable materials"],
        ]) {
            roots[name] = await ensureCategory(tx, name, { description });
        }

        for (const [name, description, parent] of [
            ["Copper", "Copper scrap & wire", "Metals"],
            ["Aluminum", "Aluminum scrap", "Metals"],
            ["Steel", "Steel & rebar scrap", "Metals"],
            ["PET", "PET bottles & flakes", "Plastics"],
            ["HDPE", "HDPE drums & pellets", "Plastics"],
        ]) {
            await ensureCategory(tx, name, {
                description,
                parentCategoryId: roots[parent].id,
            });
        }

        await ensureCategory(tx, "Hazardous Chemicals", {
            description: "Not allowed on the platform",
            eligibility: "PROHIBITED",
        });
        await ensureCategory(tx, "Rubber (Disabled)", {
            description: "Inactive category for testing",
            isActive: false,
        });

        return (await tx.materialCategory.count()) - before;
    });

    console.log(`Material categories seeded successfully (${createdCount} added).`);
};

main()
    .catch((error) => {
        console.error("Material category seed failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

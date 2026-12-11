import { prisma } from "../src/config/db.js";

const MALAK_USER = "d9fcc9cb-8015-4e27-92b8-57fbeaddcf1c";
const MALAK_CO = "96df3dc7-c124-4281-aabf-434b0091fbe6"; 
const GHAFUR_USER = "79023d05-081d-44e4-ba2b-71b5c72e5f84";
const GHAFUR_CO = "c4066697-cd0a-4a8e-9a67-f39d17d1aec4"; 

const L = {
    ghafour: {
        petFlakes: "424f5552-d39e-5908-bafc-dbe48dfbedac",   // Mixed PET Bottle Flakes - 29500
        leather: "59752047-d4e2-59a3-9531-aa33cdfaf5d3",       // Industrial Leather Cutting Waste - 26500
        copper: "59d0f956-e92f-5b0b-b367-413183efcbb3",       // Premium Copper Scrap - 285000
        floatGlass: "3358ac4f-5f91-520a-870d-603b83534d16",   // Industrial Float Glass Offcuts - 11500
        aluExtrusion: "69999e9d-16ea-5544-a255-8520eb980f61", // Aluminum Extrusion Scrap - 98000
        beechBoards: "4f71055b-c69e-50d2-8de6-423c5d1c6776",   // Kiln-Dried Beech Wood Offcuts - 42000
    },
    malak: {
        pinePlanks: "490ff23a-c131-4a93-b1d9-d79e2f8d4e26",    // Reclaimed Pine Wood Planks - 1000
        compressors: "a0c37d5e-851d-5ef6-a4e8-b00463a1b3d4",  // Used Industrial Air Compressors - 185000
        hdpeRegrind: "e9c59332-71f7-506e-81de-67ee5cf4dea7",   // HDPE Regrind - 3850
        cncMill: "d2360feb-9da1-5f89-9ba1-516afb83cb02",      // Used CNC Milling Machine
        copperCable: "0231882e-45d9-5cfc-a957-92835ef1b87a",  // Copper Cable Recovery Scrap
    },
};

const day = 24 * 60 * 60 * 1000;
const ago = (days, hour = 12) => {
    const d = new Date(Date.now() - days * day);
    d.setHours(hour, 15, 0, 0);
    return d;
};

const SPECS = [
    { buyer: "malak", seller: "ghafour", listing: "petFlakes", qty: 2, daysAgo: 150, status: "COMPLETED", ship: "DELIVERED" },
    { buyer: "malak", seller: "ghafour", listing: "beechBoards", qty: 1, daysAgo: 120, status: "COMPLETED", ship: "DELIVERED" },
    { buyer: "malak", seller: "ghafour", listing: "copper", qty: 1, daysAgo: 80, status: "ESCROW", ship: "SHIPPED" },
    { buyer: "malak", seller: "ghafour", listing: "floatGlass", qty: 4, daysAgo: 35, status: "DISPUTED", ship: "DELIVERED" },
    { buyer: "malak", seller: "ghafour", listing: "aluExtrusion", qty: 1, daysAgo: 9, status: "AWAITING_PAYMENT", ship: "NOT_STARTED" },
    
    { buyer: "ghafour", seller: "malak", listing: "pinePlanks", qty: 10, daysAgo: 140, status: "COMPLETED", ship: "DELIVERED" },
    { buyer: "ghafour", seller: "malak", listing: "hdpeRegrind", qty: 5, daysAgo: 95, status: "COMPLETED", ship: "DELIVERED" },
    { buyer: "ghafour", seller: "malak", listing: "pinePlanks", qty: 4, daysAgo: 45, status: "REFUNDED", ship: "NOT_STARTED" },
    { buyer: "ghafour", seller: "malak", listing: "compressors", qty: 2, daysAgo: 20, status: "ESCROW", ship: "PROCESSING" },
    { buyer: "ghafour", seller: "malak", listing: "hdpeRegrind", qty: 8, daysAgo: 4, status: "CANCELLED", ship: "NOT_STARTED" },
];

const trackingToken = (i) => `TK-DEMO-${Date.now().toString(36).toUpperCase()}-${i}`;

const main = async () => {
    const cleaned = await prisma.order.deleteMany({ where: { trackingToken: { startsWith: "TK-DEMO-" } } });
    if (cleaned.count) console.log(`removed ${cleaned.count} previous demo orders`);

    const listingIds = [
        ...Object.values(L.ghafour),
        ...Object.values(L.malak),
    ];
    const listings = await prisma.listing.findMany({ where: { id: { in: listingIds } } });
    const byId = new Map(listings.map((l) => [l.id, l]));

    const missing = listingIds.filter((id) => !byId.has(id));
    if (missing.length) {
        console.error("Missing listings:", missing);
        process.exitCode = 1;
        return;
    }

    const buyerOf = (who) => (who === "malak"
        ? { buyerUserId: MALAK_USER, buyerCompanyId: MALAK_CO }
        : { buyerUserId: GHAFUR_USER, buyerCompanyId: GHAFUR_CO });
    const sellerOf = (who, listing) => (who === "malak"
        ? { sellerCompanyId: MALAK_CO }
        : { sellerCompanyId: GHAFUR_CO, listingId: listing.id });

    const listingKeyOwner = (spec) => (spec.seller === "ghafour" ? "ghafour" : "malak");
    const listingIdFor = (spec) => {
        const owner = listingKeyOwner(spec);
        const key = spec.listing;
        const id = L[owner]?.[key];
        if (!id) throw new Error(`unknown listing key "${key}" for seller "${spec.seller}"`);
        return id;
    };

    for (let i = 0; i < SPECS.length; i++) {
        const spec = SPECS[i];
        const listing = byId.get(listingIdFor(spec));
        if (!listing) {
            console.warn(`skip spec ${i + 1}: listing ${listingIdFor(spec)} not found in db`);
            continue;
        }
        const qty = spec.qty;
        const unitPrice = listing.price;
        const amount = unitPrice.mul(qty);
        const createdAt = ago(spec.daysAgo);
        const paid = !["AWAITING_PAYMENT", "CANCELLED"].includes(spec.status);
        const paidAt = paid ? new Date(createdAt.getTime() + 6 * 60 * 60 * 1000) : null;
        const shippedAt = ["SHIPPED", "DELIVERED"].includes(spec.ship) ? new Date(paidAt?.getTime() + 2 * day ?? createdAt.getTime() + 3 * day) : null;
        const deliveredAt = spec.ship === "DELIVERED" ? new Date((shippedAt ?? createdAt).getTime() + 5 * day) : null;
        const completedAt = spec.status === "COMPLETED" ? new Date((deliveredAt ?? createdAt).getTime() + 3 * day) : null;
        const refundedAt = spec.status === "REFUNDED" ? new Date(createdAt.getTime() + 10 * day) : null;

        const snapshot = {
            title: listing.title,
            description: listing.description,
            type: listing.type,
            unit: listing.unit,
            price: unitPrice.toString(),
            condition: listing.condition,
            storageRequirements: listing.storageRequirements,
            defects: listing.defects,
            specifications: listing.specifications,
            shippingResponsibility: listing.shippingResponsibility,
        };

        const order = await prisma.order.create({
            data: {
                listingId: listing.id,
                ...buyerOf(spec.buyer),
                sellerCompanyId: sellerOf(spec.seller, listing).sellerCompanyId,
                amount,
                escrowAmount: spec.status === "COMPLETED" ? amount : amount,
                shippingFee: 0,
                trackingToken: trackingToken(i),
                quantity: qty,
                unitPrice,
                productSnapshot: snapshot,
                status: spec.status,
                shippingStatus: spec.ship,
                paidAt,
                shippedAt,
                deliveredAt,
                completedAt,
                refundedAt,
                escrowReleaseAt: completedAt,
                createdAt,
            },
        });
        console.log(`created order ${i + 1}/10: ${spec.status} | ${spec.buyer} buys from ${spec.seller} | ${listing.title} x${qty} = ${amount} | ${createdAt.toISOString().slice(0, 10)}`);
    }

    console.log("Done — 10 demo orders created.");
};

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());

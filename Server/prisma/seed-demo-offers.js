import { prisma } from "../src/config/db.js";

// Cross-company demo data: auctions + purchase requests between
// Malak Hany (Industrial Solutions) <-> Abdelghfour (Al-Haj company)
const MALAK_USER = "d9fcc9cb-8015-4e27-92b8-57fbeaddcf1c";
const MALAK_CO = "96df3dc7-c124-4281-aabf-434b0091fbe6";
const GHAFUR_USER = "79023d05-081d-44e4-ba2b-71b5c72e5f84";
const GHAFUR_CO = "c4066697-cd0a-4a8e-9a67-f39d17d1aec4";

const PARTIES = {
    malak: { userId: MALAK_USER, companyId: MALAK_CO },
    ghafour: { userId: GHAFUR_USER, companyId: GHAFUR_CO },
};

const day = 24 * 60 * 60 * 1000;
const at = (daysAgo, hour = 12) => {
    const d = new Date(Date.now() - daysAgo * day);
    d.setHours(hour, 15, 0, 0);
    return d;
};
const after = (daysAhead, hour = 12) => at(-daysAhead, hour);

async function createAuction({ listingId, sellerWho, startingPrice, status, startsInDays, endsInDays, bids = [], winnerParty = null, cancelReason = null }) {
    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new Error(`listing ${listingId} not found`);
    const existing = await prisma.auction.findUnique({ where: { listingId } });
    if (existing) {
        console.log(`skip auction: ${listing.title} already has auction ${existing.status}`);
        return { auction: existing, bids: [], listing, skipped: true };
    }
    const start = listing.price ?? startingPrice;
    const increment = start.mul("0.05").toDecimalPlaces(2);
    const depositAmount = start.mul("0.075").toDecimalPlaces(2);
    const startsAt = startsInDays !== null ? (startsInDays >= 0 ? after(startsInDays) : at(-startsInDays)) : null;
    const endsAt = endsInDays !== null ? (endsInDays >= 0 ? after(endsInDays) : at(-endsInDays)) : null;

    const auction = await prisma.auction.create({
        data: {
            listingId,
            startingPrice: start,
            reservePrice: null,
            minimumBidIncrement: increment,
            durationDays: 7,
            depositPercentage: 7.5,
            depositAmount,
            startsAt,
            startedAt: status === "SCHEDULED" ? null : (startsAt ?? at(10)),
            endsAt,
            originalEndsAt: endsAt,
            status,
            cancellationReason: cancelReason,
            createdAt: at(12),
        },
    });

    const createdBids = [];
    for (const b of bids) {
        const party = PARTIES[b.party];
        const bid = await prisma.bid.create({
            data: {
                auctionId: auction.id,
                userId: party.userId,
                companyId: party.companyId,
                amount: start.add(increment.mul(b.steps ?? 1)).toDecimalPlaces(2),
                createdAt: at(b.daysAgo ?? 5),
            },
        });
        createdBids.push(bid);
    }

    if (winnerParty && createdBids.length) {
        const winner = createdBids[createdBids.length - 1];
        await prisma.auction.update({
            where: { id: auction.id },
            data: {
                winnerBidId: winner.id,
                winnerPaymentDeadline: status === "AWAITING_WINNER_PAYMENT" ? after(3) : null,
            },
        });
    }
    return { auction, bids: createdBids, listing };
}

async function createRequest({ listingId, buyerWho, sellerWho, qty, status, daysAgo = 5 }) {
    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new Error(`listing ${listingId} not found`);
    const buyer = PARTIES[buyerWho];
    const createdAt = at(daysAgo);
    const isPaid = status === "PAID";
    const responded = ["APPROVED", "REJECTED", "PAID", "PRICE_CHANGE_PENDING"].includes(status);

    const existing = await prisma.purchaseRequest.findFirst({
        where: { listingId, buyerCompanyId: buyer.companyId, requestedQuantity: qty, status },
    });
    if (existing) {
        console.log(`skip request: ${status} on ${listing.title} already exists`);
        return existing;
    }

    const req = await prisma.purchaseRequest.create({
        data: {
            listingId,
            buyerCompanyId: buyer.companyId,
            buyerUserId: buyer.userId,
            requestedQuantity: qty,
            listingPriceAtRequest: listing.price,
            agreedUnitPrice: status === "PRICE_CHANGE_PENDING" ? listing.price.mul("1.05").toDecimalPlaces(2) : null,
            status,
            responseDeadline: ["PENDING", "PRICE_CHANGE_PENDING"].includes(status) ? after(2) : null,
            paymentDeadline: isPaid || status === "APPROVED" ? after(3) : null,
            respondedAt: responded ? new Date(createdAt.getTime() + day) : null,
            respondedById: responded ? PARTIES[sellerWho].userId : null,
            responseReason: status === "REJECTED" ? "Quantity not available in the requested timeframe." : null,
            createdAt,
        },
    });

    if (isPaid) {
        const amount = listing.price.mul(qty);
        await prisma.order.create({
            data: {
                purchaseRequestId: req.id,
                listingId,
                buyerCompanyId: buyer.companyId,
                sellerCompanyId: PARTIES[sellerWho].companyId,
                buyerUserId: buyer.userId,
                amount,
                escrowAmount: amount,
                shippingFee: 0,
                trackingToken: `TK-REQ-${Date.now().toString(36).toUpperCase()}-${req.id.slice(0, 6)}`,
                quantity: qty,
                unitPrice: listing.price,
                productSnapshot: {
                    title: listing.title,
                    type: listing.type,
                    unit: listing.unit,
                    price: listing.price.toString(),
                    condition: listing.condition,
                },
                status: "ESCROW",
                shippingStatus: "PROCESSING",
                paidAt: new Date(createdAt.getTime() + 2 * day),
                createdAt: new Date(createdAt.getTime() + 2 * day),
            },
        });
    }
    return req;
}

const main = async () => {
    // ---------- AUCTIONS ----------
    // Ghafour's listings -> Malak bids
    const a1 = await createAuction({
        listingId: "59752047-d4e2-59a3-9531-aa33cdfaf5d3", // Industrial Leather Cutting Waste
        sellerWho: "ghafour", status: "AWAITING_WINNER_PAYMENT",
        startsInDays: -9, endsInDays: -2,
        bids: [{ party: "malak", steps: 3, daysAgo: 6 }, { party: "malak", steps: 5, daysAgo: 3 }],
        winnerParty: "malak",
    });
    console.log(`auction AWAITING_WINNER_PAYMENT: ${a1.listing.title} (malak winning, unpaid)`);

    const a2 = await createAuction({
        listingId: "5b4c1024-6578-5c17-a743-05ff2c6d7b81", // Tempered Glass Production Offcuts
        sellerWho: "ghafour", status: "ACTIVE",
        startsInDays: -1, endsInDays: 3,
        bids: [{ party: "malak", steps: 1, daysAgo: 0 }],
    });
    console.log(`auction ACTIVE: ${a2.listing.title}`);

    const a3 = await createAuction({
        listingId: "db3f7008-00bb-58ce-942e-69cb7dbdb7a9", // PP Industrial Plastic Regrind
        sellerWho: "ghafour", status: "SCHEDULED",
        startsInDays: 5, endsInDays: 12,
        bids: [],
    });
    console.log(`auction SCHEDULED: ${a3.listing.title}`);

    // Malak's listings -> Ghafour bids
    const a4 = await createAuction({
        listingId: "490ff23a-c131-4a93-b1d9-d79e2f8d4e26", // Reclaimed Pine Wood Planks
        sellerWho: "malak", status: "ENDED",
        startsInDays: -12, endsInDays: -5,
        bids: [{ party: "ghafour", steps: 4, daysAgo: 8 }, { party: "ghafour", steps: 7, daysAgo: 4 }],
        winnerParty: "ghafour",
    });
    if (!a4.skipped) {
        const winningBid = a4.bids[a4.bids.length - 1];
        await prisma.auction.update({ where: { id: a4.auction.id }, data: { status: "SOLD" } });
        const soldAmount = winningBid.amount;
        await prisma.order.create({
        data: {
            auctionId: a4.auction.id,
            winningBidId: winningBid.id,
            listingId: a4.listing.id,
            buyerCompanyId: GHAFUR_CO,
            sellerCompanyId: MALAK_CO,
            buyerUserId: GHAFUR_USER,
            amount: soldAmount,
            escrowAmount: soldAmount,
            shippingFee: 0,
            trackingToken: `TK-AUC-${Date.now().toString(36).toUpperCase()}`,
            quantity: 20,
            unitPrice: a4.listing.price,
            productSnapshot: {
                title: a4.listing.title,
                type: a4.listing.type,
                unit: a4.listing.unit,
                price: a4.listing.price.toString(),
                condition: a4.listing.condition,
            },
            status: "ESCROW",
            shippingStatus: "SHIPPED",
            shippedAt: at(2),
            paidAt: at(6),
            createdAt: at(6),
        },
        });
        console.log(`auction SOLD: ${a4.listing.title} -> order created (ghafour won)`);
    } else {
        console.log(`auction SOLD: ${a4.listing.title} (already seeded)`);
    }

    await createAuction({
        listingId: "a0c37d5e-851d-5ef6-a4e8-b00463a1b3d4", // Used Industrial Air Compressors (draft)
        sellerWho: "malak", status: "CANCELLED",
        startsInDays: -8, endsInDays: -1,
        bids: [{ party: "ghafour", steps: 2, daysAgo: 7 }],
        cancelReason: "Seller withdrew the lot before the auction ended.",
    });
    console.log("auction CANCELLED: Used Industrial Air Compressors");

    // ---------- PURCHASE REQUESTS ----------
    const r1 = await createRequest({ listingId: "59d0f956-e92f-5b0b-b367-413183efcbb3", buyerWho: "malak", sellerWho: "ghafour", qty: 1, status: "PENDING", daysAgo: 1 });
    console.log(`request PENDING: malak -> ${r1.listingId.slice(0, 8)}`);

    const r2 = await createRequest({ listingId: "c8b0cc9c-707b-51fd-ad59-b778d4d09b46", buyerWho: "malak", sellerWho: "ghafour", qty: 50, status: "REJECTED", daysAgo: 6 });
    console.log(`request REJECTED`);

    const r3 = await createRequest({ listingId: "d6d61709-18e4-5779-8ca1-693b5ba7b6e1", buyerWho: "malak", sellerWho: "ghafour", qty: 30, status: "PRICE_CHANGE_PENDING", daysAgo: 3 });
    console.log(`request PRICE_CHANGE_PENDING`);

    const r4 = await createRequest({ listingId: "e9c59332-71f7-506e-81de-67ee5cf4dea7", buyerWho: "ghafour", sellerWho: "malak", qty: 10, status: "APPROVED", daysAgo: 4 });
    console.log(`request APPROVED`);

    const r5 = await createRequest({ listingId: "e9c59332-71f7-506e-81de-67ee5cf4dea7", buyerWho: "ghafour", sellerWho: "malak", qty: 4, status: "PAID", daysAgo: 12 });
    console.log(`request PAID (+ linked order)`);

    const r6 = await createRequest({ listingId: "acc8c183-b9b3-5d99-bfe3-4753478c38e3", buyerWho: "ghafour", sellerWho: "malak", qty: 8, status: "EXPIRED", daysAgo: 15 });
    console.log(`request EXPIRED`);

    const r7 = await createRequest({ listingId: "a78092d6-535f-59a1-bbfb-88bcd96ca668", buyerWho: "malak", sellerWho: "ghafour", qty: 100, status: "CANCELLED", daysAgo: 9 });
    console.log(`request CANCELLED`);

    console.log("\nDone — 5 auctions + 7 purchase requests created.");
};

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());

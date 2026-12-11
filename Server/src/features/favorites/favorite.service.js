import prisma from "../../config/db.js";
import generateError from "../../utils/generate.error.js";
import { LISTING_INCLUDE, serializeListing } from "../Listing/read/listing.read.service.js";

const TARGET_FIELDS = { listing: "listingId", auction: "auctionId" };

const requireTarget = ({ listingId, auctionId }) => {
    const listing = typeof listingId === "string" && listingId.trim() ? listingId.trim() : null;
    const auction = typeof auctionId === "string" && auctionId.trim() ? auctionId.trim() : null;
    if ((listing && auction) || (!listing && !auction)) {
        throw generateError("Provide exactly one of listingId or auctionId", 400);
    }
    return listing ? { listingId: listing } : { auctionId: auction };
};

const assertTargetExists = async (tx, target) => {
    if (target.listingId) {
        const listing = await tx.listing.findUnique({ where: { id: target.listingId }, select: { id: true } });
        if (!listing) throw generateError("Listing not found", 404);
        return;
    }
    const auction = await tx.auction.findUnique({ where: { id: target.auctionId }, select: { id: true } });
    if (!auction) throw generateError("Auction not found", 404);
};

export async function listMyFavorites({ userId }) {
    const rows = await prisma.favorite.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: {
            listing: { include: LISTING_INCLUDE },
            auction: {
                include: {
                    listing: { include: LISTING_INCLUDE },
                },
            },
        },
    });

    const listingIds = [];
    const auctionIds = [];
    const listings = [];
    const auctions = [];

    for (const row of rows) {
        if (row.listingId) {
            listingIds.push(row.listingId);
            if (row.listing) listings.push(serializeListing(row.listing));
        }
        if (row.auctionId) {
            auctionIds.push(row.auctionId);
            if (row.auction) {
                auctions.push({
                    id: row.auction.id,
                    listingId: row.auction.listingId,
                    listing: row.auction.listing ? serializeListing(row.auction.listing) : null,
                });
            }
        }
    }

    return { listingIds, auctionIds, listings, auctions };
}

export async function toggleFavorite({ userId, listingId, auctionId }) {
    const target = requireTarget({ listingId, auctionId });
    const field = TARGET_FIELDS[target.listingId ? "listing" : "auction"];

    return prisma.$transaction(async (tx) => {
        await assertTargetExists(tx, target);
        const existing = await tx.favorite.findFirst({
            where: { userId, [field]: target[field] },
            select: { id: true },
        });
        if (existing) {
            await tx.favorite.delete({ where: { id: existing.id } });
            return { favorited: false };
        }
        await tx.favorite.create({ data: { userId, ...target } });
        return { favorited: true };
    });
}

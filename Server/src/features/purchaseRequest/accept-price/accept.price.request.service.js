import { prisma } from "../../../config/db.js";
import generateError from "../../../utils/generate.error.js";
import { notifyUser } from "../../notifications/user.notification.service.js";

const acceptPricePurchaseRequestService = async ({
    requestId,
    userId,
    companyId,
    db = prisma,
    now = new Date(),
}) => db.$transaction(async (tx) => {
    const requestBeforeLock = await tx.purchaseRequest.findUnique({
        where: { id: requestId },
        select: { listingId: true },
    });
    if (!requestBeforeLock) {
        throw generateError("Purchase request not found", 404);
    }

    await tx.$queryRaw`SELECT "id" FROM "Listing" WHERE "id" = ${requestBeforeLock.listingId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "PurchaseRequest" WHERE "id" = ${requestId}::uuid FOR UPDATE`;

    const request = await tx.purchaseRequest.findUnique({
        where: { id: requestId },
        include: { listing: true },
    });
    if (!request) {
        throw generateError("Purchase request not found", 404);
    }
    if (request.status !== "PRICE_CHANGE_PENDING") {
        throw generateError("Only price-change requests can accept the new price", 400);
    }
    if (request.buyerCompanyId !== companyId) {
        throw generateError("You cannot respond to another company's purchase request", 403);
    }

    const updated = await tx.purchaseRequest.update({
        where: { id: request.id },
        data: {
            status: "PENDING",
            listingPriceAtRequest: request.listing.price,
        },
    });

    const sellerUserId = request.listing.managerId ?? request.listing.createdById;
    if (sellerUserId) {
        await notifyUser(tx, sellerUserId, {
            eventKey: `purchase-request-price-accepted:${request.id}`,
            type: "PURCHASE_REQUEST_PRICE_ACCEPTED",
            message: "The buyer accepted the new price. The request is pending your approval.",
            resourceType: "PurchaseRequest",
            resourceId: request.id,
            payload: { unitPrice: request.listing.price.toString() },
        });
    }

    return updated;
});

export { acceptPricePurchaseRequestService };

import asyncWrapper from "../../middlewares/async.wrapper.js";
import generateError from "../../utils/generate.error.js";
import { prisma } from "../../config/db.js";
import {
  buildActivityHeatmap,
  serializeAuctionItem,
  serializeListingItem,
  serializeTeamMember,
} from "./profile.summary.helper.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const publicCompanyProfileController = asyncWrapper(async (req, res) => {
  const { id } = req.params;
  if (!UUID_RE.test(id)) {
    throw generateError("Company not found", 404);
  }

  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

  const [company, auctions, salesAgg, completedAgg, teamMembers, listingDates, orderDates, bidDates, requestDates, memberDates, ordersAgg, pendingOrdersAgg, purchasesAgg] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        country: true,
        city: true,
        street: true,
        verificationStatus: true,
        status: true,
        createdAt: true,
        listings: {
          where: { status: "PUBLISHED" },
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            title: true,
            description: true,
            price: true,
            unit: true,
            availableQuantity: true,
            totalQuantity: true,
            status: true,
            salesMethod: true,
            createdAt: true,
            category: { select: { name: true } },
            media: {
              where: { type: "IMAGE" },
              orderBy: { displayOrder: "asc" },
              take: 1,
              select: { url: true },
            },
            auction: {
              select: {
                id: true,
                status: true,
                startingPrice: true,
                endsAt: true,
                bids: { orderBy: { amount: "desc" }, take: 1, select: { amount: true } },
              },
            },
          },
        },
        _count: {
          select: {
            users: { where: { status: "ACTIVE" } },
            listings: { where: { status: "PUBLISHED" } },
          },
        },
      },
    }),
    prisma.auction.findMany({
      where: { listing: { companyId: id, status: "PUBLISHED" } },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        listingId: true,
        startingPrice: true,
        status: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,
        listing: {
          select: {
            id: true,
            title: true,
            unit: true,
            availableQuantity: true,
            media: {
              where: { type: "IMAGE" },
              orderBy: { displayOrder: "asc" },
              take: 1,
              select: { url: true },
            },
          },
        },
        bids: { orderBy: { amount: "desc" }, take: 1, select: { amount: true } },
        _count: { select: { bids: true } },
      },
    }),
    prisma.order.aggregate({
      where: { sellerCompanyId: id, status: { in: ["COMPLETED", "ESCROW"] } },
      _count: { id: true },
      _sum: { amount: true },
    }),
    prisma.order.aggregate({
      where: { sellerCompanyId: id, status: "COMPLETED" },
      _count: { id: true },
      _sum: { amount: true },
    }),
    prisma.user.findMany({
      where: { companyId: id, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
        roles: { select: { name: true } },
        _count: { select: { createdListings: { where: { status: "PUBLISHED" } }, bids: true } },
      },
    }),
    prisma.listing.findMany({
      where: { companyId: id, createdAt: { gte: twoYearsAgo } },
      select: { createdAt: true },
    }),
    prisma.order.findMany({
      where: {
        OR: [{ sellerCompanyId: id }, { buyerCompanyId: id }],
        createdAt: { gte: twoYearsAgo },
      },
      select: { createdAt: true },
    }),
    prisma.bid.findMany({
      where: { companyId: id, createdAt: { gte: twoYearsAgo } },
      select: { createdAt: true },
    }),
    prisma.purchaseRequest.findMany({
      where: { buyerCompanyId: id, createdAt: { gte: twoYearsAgo } },
      select: { createdAt: true },
    }),
    prisma.user.findMany({
      where: { companyId: id, createdAt: { gte: twoYearsAgo } },
      select: { createdAt: true },
    }),
    prisma.order.aggregate({
      where: {
        OR: [{ sellerCompanyId: id }, { buyerCompanyId: id }],
        status: { not: "CANCELLED" },
      },
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: {
        OR: [{ sellerCompanyId: id }, { buyerCompanyId: id }],
        status: { in: ["AWAITING_PAYMENT", "ESCROW", "DISPUTED"] },
      },
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: {
        buyerCompanyId: id,
        status: { in: ["COMPLETED", "ESCROW"] },
      },
      _count: { id: true },
      _sum: { amount: true },
    }),
  ]);

  if (!company) {
    throw generateError("Company not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Company profile retrieved successfully",
    data: {
      company: {
        id: company.id,
        name: company.name,
        description: company.description,
        country: company.country,
        city: company.city,
        street: company.street,
        verificationStatus: company.verificationStatus,
        createdAt: company.createdAt,
        membersCount: company._count.users,
        listingsCount: company._count.listings,
        auctionsCount: auctions.length,
        completedSalesCount: salesAgg._count?.id ?? 0,
        totalRevenue: salesAgg._sum?.amount?.toString?.() ?? "0",
        completedDealsCount: completedAgg._count?.id ?? 0,
        completedRevenue: completedAgg._sum?.amount?.toString?.() ?? "0",
        ordersCount: ordersAgg._count?.id ?? 0,
        pendingOrdersCount: pendingOrdersAgg._count?.id ?? 0,
        purchasesCount: purchasesAgg._count?.id ?? 0,
        purchasesTotal: purchasesAgg._sum?.amount?.toString?.() ?? "0",
        bidsCount: teamMembers.reduce((sum, m) => sum + (m._count?.bids ?? 0), 0),
        listings: company.listings.map(serializeListingItem),
        auctions: auctions.map(serializeAuctionItem),
        teamMembers: teamMembers.map(serializeTeamMember),
        activityHeatmap: buildActivityHeatmap([
          ...listingDates.map((x) => x.createdAt),
          ...orderDates.map((x) => x.createdAt),
          ...bidDates.map((x) => x.createdAt),
          ...requestDates.map((x) => x.createdAt),
          ...memberDates.map((x) => x.createdAt),
        ]),
      },
    },
  });
});

export default publicCompanyProfileController;

import { Prisma } from "../../generated/prisma/client.ts";
import generateError from "../../utils/generate.error.js";
import { getPlatformWallet } from "./platform.company.service.js";
import {
    changeLockedBalance,
    creditAvailableWallet,
} from "./wallet.ledger.service.js";
import { sameMoney, toDecimal } from "./money.js";

const Decimal = Prisma.Decimal;
const PLATFORM_FEE_RATE = new Decimal("0.1");

const buyerPlatformFee = (productAmount) =>
    toDecimal(productAmount ?? 0)
        .mul(PLATFORM_FEE_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

// Order money layout:
//   amount        = product + shipping + buyerFee (what the buyer paid)
//   platformFee   = buyer-side platform commission (10% of product)
//   escrowAmount  = amount - shipping for new orders (shipping is credited to
//                   the platform wallet at payment time); legacy orders locked
//                   the full amount including shipping.
const escrowBreakdown = (order) => {
    const amount = toDecimal(order.amount);
    const shipping = toDecimal(order.shippingAmount ?? order.shippingFee ?? 0);
    const buyerFee = toDecimal(order.platformFee ?? 0);
    const product = amount.minus(shipping).minus(buyerFee);
    const sellerFee = product
        .mul(PLATFORM_FEE_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const sellerAmount = product.minus(sellerFee);
    const locked = toDecimal(order.escrowAmount ?? 0);
    const shippingInEscrow = shipping.greaterThan(0) && sameMoney(locked, amount);
    const platformFromEscrow = sellerFee.plus(buyerFee).plus(
        shippingInEscrow ? shipping : toDecimal(0),
    );
    const expectedLocked = sellerAmount.plus(sellerFee).plus(buyerFee).plus(
        shippingInEscrow ? shipping : toDecimal(0),
    );
    return {
        amount,
        shipping,
        buyerFee,
        product,
        sellerFee,
        sellerAmount,
        locked,
        shippingInEscrow,
        platformFromEscrow,
        expectedLocked,
    };
};

const splitEscrowAmount = (amount, shippingAmount = 0, platformFee = 0) => {
    const total = toDecimal(amount);
    const shipping = toDecimal(shippingAmount ?? 0);
    const buyerFee = toDecimal(platformFee ?? 0);
    const product = total.minus(shipping).minus(buyerFee).greaterThanOrEqualTo(0)
        ? total.minus(shipping).minus(buyerFee)
        : toDecimal(0);
    const fee = product.mul(PLATFORM_FEE_RATE).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const sellerAmount = product.minus(fee);
    return {
        total,
        shipping,
        product,
        fee,
        sellerAmount,
        shippingFee: shipping,
        platformAmount: fee.plus(buyerFee).plus(shipping),
    };
};

const settleEscrowToSeller = async (tx, {
    order,
    actorUserId,
    keyPrefix = `order:${order.id}`,
}) => {
    const breakdown = escrowBreakdown(order);
    const { locked, sellerAmount, sellerFee, buyerFee, shipping, shippingInEscrow, platformFromEscrow, expectedLocked } = breakdown;
    if (!sameMoney(locked, expectedLocked)) {
        throw generateError("Order escrow amount does not match the expected locked funds", 409);
    }

    const { wallet: platformWallet, company: platformCompany } = await getPlatformWallet(tx);

    await changeLockedBalance(tx, {
        walletId: platformWallet.id,
        amount: locked,
        direction: "DECREASE",
        type: "ESCROW_RELEASE",
        idempotencyKey: `${keyPrefix}:escrow-release`,
        description: "Release order escrow",
        ...(actorUserId && { actorUserId }),
        orderId: order.id,
    });

    await creditAvailableWallet(tx, {
        companyId: order.sellerCompanyId,
        amount: sellerAmount,
        type: "ESCROW_RELEASE",
        idempotencyKey: `${keyPrefix}:seller-credit`,
        description: "Order proceeds released from escrow",
        ...(actorUserId && { actorUserId }),
        orderId: order.id,
        createIfMissing: true,
    });

    const platformFeeTotal = sellerFee.plus(buyerFee);
    if (platformFeeTotal.greaterThan(0)) {
        await creditAvailableWallet(tx, {
            companyId: platformCompany.id,
            amount: platformFeeTotal,
            type: "PLATFORM_FEE",
            idempotencyKey: `${keyPrefix}:platform-fee`,
            description: "Platform commission on order",
            ...(actorUserId && { actorUserId }),
            orderId: order.id,
        });
    }

    if (shippingInEscrow && shipping.greaterThan(0)) {
        await creditAvailableWallet(tx, {
            companyId: platformCompany.id,
            amount: shipping,
            type: "SHIPPING_FEE",
            idempotencyKey: `${keyPrefix}:shipping-fee`,
            description: "Platform-collected shipping fee",
            ...(actorUserId && { actorUserId }),
            orderId: order.id,
        });
    }

    return {
        total: breakdown.amount,
        shipping,
        fee: platformFeeTotal,
        sellerAmount,
        shippingFee: shipping,
        platformAmount: platformFromEscrow,
    };
};

export { PLATFORM_FEE_RATE, buyerPlatformFee, escrowBreakdown, settleEscrowToSeller, splitEscrowAmount };

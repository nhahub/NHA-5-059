import asyncWrapper from "../../middlewares/async.wrapper.js";
import generateError from "../../utils/generate.error.js";
import { listMyFavorites, toggleFavorite } from "./favorite.service.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const optionalUuid = (value, field) => {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string" || !UUID_RE.test(value)) {
        throw generateError(`${field} must be a valid id`, 400);
    }
    return value;
};

export const listMyFavoritesController = asyncWrapper(async (req, res) => {
    const data = await listMyFavorites({ userId: req.userData.userId });
    res.status(200).json({ success: true, data });
});

export const toggleFavoriteController = asyncWrapper(async (req, res) => {
    const { listingId, auctionId } = req.body ?? {};
    const data = await toggleFavorite({
        userId: req.userData.userId,
        listingId: optionalUuid(listingId, "listingId"),
        auctionId: optionalUuid(auctionId, "auctionId"),
    });
    res.status(200).json({ success: true, data });
});

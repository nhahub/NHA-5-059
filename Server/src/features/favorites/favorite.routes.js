import express from "express";
import { verifyAccessToken } from "../../middlewares/verify.tokens.js";
import { listMyFavoritesController, toggleFavoriteController } from "./favorite.controller.js";

const router = express.Router();

router.use(verifyAccessToken);

router.get("/", listMyFavoritesController);
router.post("/toggle", toggleFavoriteController);

export default router;

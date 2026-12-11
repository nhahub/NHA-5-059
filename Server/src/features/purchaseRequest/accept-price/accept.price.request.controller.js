import asyncWrapper from "../../../middlewares/async.wrapper.js";
import generateError from "../../../utils/generate.error.js";
import { acceptPricePurchaseRequestService } from "./accept.price.request.service.js";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const acceptPricePurchaseRequestController = asyncWrapper(async (req, res) => {
    if (!UUID_PATTERN.test(req.params.requestId)) {
        throw generateError("requestId must be a valid UUID", 400);
    }

    const data = await acceptPricePurchaseRequestService({
        requestId: req.params.requestId,
        userId: req.userData.userId,
        companyId: req.userData.companyId,
    });

    res.status(200).json({
        success: true,
        message: "New listing price accepted",
        data,
    });
});

export { acceptPricePurchaseRequestController };

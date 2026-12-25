
import { Router } from "express";

import { healthRouter } from "./health.routes.js";
import { restaurantRouter } from "./restaurant.routes.js";
import { authRouter } from "./auth.routes.js";
import { evalRouter } from "./eval.routes.js";
import { profileRouter } from "./profile.routes.js";
import { cartRouter } from "./cart.routes.js";
import { orderRouter } from "./order.routes.js";
import { chatRouter } from "./chat.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/restaurants", restaurantRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/eval", evalRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/chat", chatRouter);


import { Router } from "express";
import passport from "passport";
import User from "../models/user.model.js";
import jwt from "jsonwebtoken";
import { sendAuthNotification } from "../config/mq.js";

const router = Router();

router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] }),
);

router.get(
  "/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: "/login",
  }),
  async (req, res) => {
    try {
      const { id, emails, displayName, photos } = req.user;
      const email = emails[0].value;
      const avatar = photos[0].value;

      let user = await User.findOne({ googleId: id });

      await sendAuthNotification({
        userId: user._id,
        action: "user_login",
        timestamp: new Date().toISOString(),
        email: email,
      });

      if (!user) {
        user = await User.create({
          googleId: id,
          email,
          name: displayName,
          avatar,
        });
      }

      const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
        expiresIn: "1h",
      });

      res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
      });
      res.redirect("/");
    } catch (error) {
      console.error("Error during Google authentication:", error);
      res.status(500).json({ error: "Internal server error" });
      res.redirect("/");
    }
  },
);

export default router;

import "dotenv/config";

import express from "express";
import morgan from "morgan";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.route.js";

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));
app.use(cookieParser());
app.use(passport.initialize());

// Validate required environment variables
const requiredEnvVariables = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];

for (const variable of requiredEnvVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing required environment variable: ${variable}`);
  }
}

// Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "http://localhost/api/auth/google/callback",
    },
    (accessToken, refreshToken, profile, done) => {
      return done(null, profile);
    },
  ),
);

// Health check
app.get("/api/healthz", (req, res) => {
  res.status(200).json({
    message: "Welcome to the Auth API",
  });
});

// Readiness check
app.get("/api/readyz", (req, res) => {
  res.status(200).json({
    message: "Auth API is ready",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

export default app;

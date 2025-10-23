import express from "express";
import cors from "cors";
import UserRoute from "./routes/UserRoute.js";
import LikeRoute from "./routes/LikeRoute.js";
import NewRoute from "./routes/NewRoute.js";
import CommentRoute from './routes/CommentRoute.js';
import CategoryRoute from "./routes/CategoryRoute.js";
import RecommendRoute from "./routes/RecommendRoute.js";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import db from "./config/Database.js";
import path from "path";

// Import models dan asosiasi agar relasi aktif
import "./models/UserModel.js";
import "./models/LikeModel.js";
import "./models/NewModel.js";
import "./models/CategoryModel.js";
import "./models/AdminModel.js";
import "./models/CommentModel.js";
import "./models/associations.js";

// Import untuk endpoint tambahan
import Like from './models/LikeModel.js';
import { verifyToken } from './middleware/VerifyToken.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5004;

// Middleware
app.use(cookieParser());
app.use(cors({ credentials: true, origin: "http://localhost:3000" }));
app.use(express.json());

// Health check - taruh di paling atas
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'express-backend',
    recommendationService: process.env.RECOMMENDATION_SERVICE_URL || 'http://localhost:6000'
  });
});

// Endpoint khusus untuk recommendation service
// GET /likes - untuk collaborative filtering di Python
app.get('/likes', verifyToken, async (req, res) => {
  try {
    const likes = await Like.findAll({
      attributes: ['userId', 'newsId'],
      raw: true
    });
    
    console.log(`[GET /likes] Returning ${likes.length} likes for recommendation service`);
    res.json(likes);
  } catch (error) {
    console.error('[GET /likes] Error:', error);
    res.status(500).json({ 
      message: error.message,
      data: []
    });
  }
});

// Routes - taruh setelah endpoint khusus
app.use(UserRoute);
app.use(NewRoute);
app.use(LikeRoute);
app.use(CategoryRoute);
app.use(CommentRoute);
app.use(RecommendRoute);

// Static files (uncomment jika diperlukan)
// app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Database sync dan start server
(async () => {
  try {
    await db.sync();
    console.log("✓ Database synced successfully!");

    app.listen(port, () => {
      console.log(`\n========================================`);
      console.log(`✓ Express Backend Server is running`);
      console.log(`  Port: ${port}`);
      console.log(`  URL: http://localhost:${port}`);
      console.log(`  Health: http://localhost:${port}/health`);
      console.log(`  Recommendation Service: ${process.env.RECOMMENDATION_SERVICE_URL || 'http://localhost:6000'}`);
      console.log(`========================================\n`);
    });
  } catch (error) {
    console.error("❌ DB Sync Error:", error);
    process.exit(1);
  }
})();
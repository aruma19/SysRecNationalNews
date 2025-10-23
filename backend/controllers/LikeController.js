// import Like from "../models/LikeModel.js";
// import New from "../models/NewModel.js";
// import Category from "../models/CategoryModel.js";

// // Tambah like
// export const likedNews = async (req, res) => {
//   try {
//     const { newsId } = req.body;
//     const userId = req.userId;

//     // Cek apakah user sudah like
//     const existingLike = await Like.findOne({
//       where: { userId, newsId }
//     });
//     if (existingLike) return res.status(409).json({ message: "Sudah disukai" });

//     await Like.create({ userId, newsId });
//     res.status(201).json({ message: "Berita disukai" });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

// // Ambil daftar berita yang disukai oleh user
// export const getLikedNews = async (req, res) => {
//   try {
//     const userId = req.userId;

//     const likedNews = await New.findAll({
//       include: [
//         {
//           model: Like,
//           where: { userId },
//           attributes: [] // kita nggak butuh kolom dari Like
//         },
//         {
//           model: Category,
//           attributes: ["category"]
//         }
//       ],
//       attributes: ["id", "title", "description", "url", "author", "image_small", "image_large", "iso_date"]
//     });

//     if (likedNews.length === 0) {
//       return res.status(404).json({ message: "Tidak ditemukan like oleh user ini" });
//     }

//     res.status(200).json(likedNews);
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: error.message });
//   }
// };

// // **TAMBAHAN BARU: Untuk Recommendation System**
// // Ambil SEMUA data likes (userId dan newsId saja) untuk collaborative filtering
// export const getAllLikes = async (req, res) => {
//   try {
//     const likes = await Like.findAll({
//       attributes: ['userId', 'newsId'],
//       raw: true // Return plain objects, bukan Sequelize instances
//     });

//     res.status(200).json(likes);
//   } catch (error) {
//     console.error('Error fetching all likes:', error);
//     res.status(500).json({ message: error.message });
//   }
// };

// // Cek apakah user sudah like berita tertentu
// export const checkLikeStatus = async (req, res) => {
//   try {
//     const userId = req.userId;
//     const newsId = req.params.id;

//     const like = await Like.findOne({
//       where: { userId, newsId }
//     });

//     res.status(200).json({ liked: !!like });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

// // Hapus like (unlike)
// export const unLikedNews = async (req, res) => {
//   try {
//     const userId = req.userId;
//     const newsId = req.params.id;

//     const like = await Like.findOne({ where: { userId, newsId } });
//     if (!like) return res.status(404).json({ message: "Like tidak ditemukan" });

//     await Like.destroy({ where: { userId, newsId } });
//     res.status(200).json({ message: "Berita di-unlike" });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

// // Hitung jumlah like untuk berita tertentu
// export const getLikeCount = async (req, res) => {
//   try {
//     const newsId = req.params.id;
//     const count = await Like.count({ where: { newsId } });
//     res.status(200).json({ count });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

import Like from "../models/LikeModel.js";
import New from "../models/NewModel.js";
import Category from "../models/CategoryModel.js";

// Tambah like
export const likedNews = async (req, res) => {
  try {
    const { newsId } = req.body;
    const userId = req.userId;

    // Cek apakah user sudah like
    const existingLike = await Like.findOne({
      where: { userId, newsId }
    });
    if (existingLike) return res.status(409).json({ message: "Sudah disukai" });

    await Like.create({ userId, newsId });
    res.status(201).json({ message: "Berita disukai" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Ambil daftar berita yang disukai oleh user
export const getLikedNews = async (req, res) => {
  try {
    const userId = req.userId;

    const likedNews = await New.findAll({
      include: [
        {
          model: Like,
          where: { userId },
          attributes: [] // kita nggak butuh kolom dari Like
        },
        {
          model: Category,
          attributes: ["category"]
        }
      ],
      attributes: ["id", "title", "description", "url", "author", "image_small", "image_large", "iso_date"]
    });

    if (likedNews.length === 0) {
      return res.status(404).json({ message: "Tidak ditemukan like oleh user ini" });
    }

    res.status(200).json(likedNews);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// **PERBAIKAN: Untuk Recommendation System**
// Ambil SEMUA data likes (userId dan newsId saja) untuk collaborative filtering
export const getAllLikes = async (req, res) => {
  try {
    const likes = await Like.findAll({
      attributes: ['userId', 'newsId'],
      raw: true // Return plain objects, bukan Sequelize instances
    });

    console.log(`[LikeController] Returning ${likes.length} likes`);
    console.log(`[LikeController] Sample data:`, likes.slice(0, 3));

    // PENTING: Pastikan format data konsisten dengan camelCase
    const formattedLikes = likes.map(like => ({
      userId: parseInt(like.userId),
      newsId: parseInt(like.newsId)
    }));

    res.status(200).json(formattedLikes);
  } catch (error) {
    console.error('[LikeController] Error fetching all likes:', error);
    res.status(500).json({ 
      message: error.message,
      data: []
    });
  }
};

// Cek apakah user sudah like berita tertentu
export const checkLikeStatus = async (req, res) => {
  try {
    const userId = req.userId;
    const newsId = req.params.id;

    const like = await Like.findOne({
      where: { userId, newsId }
    });

    res.status(200).json({ liked: !!like });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Hapus like (unlike)
export const unLikedNews = async (req, res) => {
  try {
    const userId = req.userId;
    const newsId = req.params.id;

    const like = await Like.findOne({ where: { userId, newsId } });
    if (!like) return res.status(404).json({ message: "Like tidak ditemukan" });

    await Like.destroy({ where: { userId, newsId } });
    res.status(200).json({ message: "Berita di-unlike" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Hitung jumlah like untuk berita tertentu
export const getLikeCount = async (req, res) => {
  try {
    const newsId = req.params.id;
    const count = await Like.count({ where: { newsId } });
    res.status(200).json({ count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
import express from 'express';
import fetch from 'node-fetch';

const router = express.Router();

// Rekomendasi berbasis konten
router.get('/recommend/content/:id', async (req, res) => {
  try {
    const limit = req.query.limit || 5;
    const response = await fetch(`http://localhost:6000/recommend/content/${req.params.id}?limit=${limit}`);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Error fetching recommendation:', error);
    res.status(500).json({ message: 'Gagal memuat rekomendasi' });
  }
});

// Rekomendasi berbasis kolaboratif
router.get('/recommend/collab/:userId', async (req, res) => {
  try {
    const limit = req.query.limit || 5;
    const response = await fetch(`http://localhost:6000/recommend/collab/${req.params.userId}?limit=${limit}`);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Error fetching collaborative recommendation:', error);
    res.status(500).json({ message: 'Gagal memuat rekomendasi kolaboratif' });
  }
});

export default router;

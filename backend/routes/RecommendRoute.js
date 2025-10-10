import express from 'express';
const router = express.Router();

const RECOMMENDATION_SERVICE_URL = process.env.RECOMMENDATION_SERVICE_URL || 'http://localhost:6000';

// Rekomendasi berbasis konten
router.get('/recommend/content/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const limit = req.query.limit || 3;
    
    console.log(`[Content-Based] Forwarding request for news ID: ${id}, limit: ${limit}`);
    
    // Forward Authorization header ke recommendation service
    const headers = {};
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }
    
    const response = await fetch(
      `${RECOMMENDATION_SERVICE_URL}/recommend/content/${id}?limit=${limit}`,
      { headers }
    );
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Content-Based] Recommendation service error (${response.status}):`, errorText);
      
      return res.status(response.status).json({ 
        message: 'Gagal memuat rekomendasi dari service',
        error: errorText,
        data: []
      });
    }
    
    const data = await response.json();
    console.log(`[Content-Based] Successfully fetched ${Array.isArray(data) ? data.length : 0} recommendations`);
    
    // Pastikan response selalu dalam format array
    if (Array.isArray(data)) {
      res.json(data);
    } else if (data && Array.isArray(data.data)) {
      res.json(data.data);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('[Content-Based] Error fetching recommendation:', error.message);
    res.status(500).json({ 
      message: 'Gagal memuat rekomendasi',
      error: error.message,
      data: []
    });
  }
});

// Rekomendasi berbasis kolaboratif
router.get('/recommend/collab/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = req.query.limit || 6;
    
    console.log(`[Collaborative] Forwarding request for user ID: ${userId}, limit: ${limit}`);
    
    // Forward Authorization header ke recommendation service
    const headers = {};
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }
    
    const response = await fetch(
      `${RECOMMENDATION_SERVICE_URL}/recommend/collab/${userId}?limit=${limit}`,
      { headers }
    );
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Collaborative] Recommendation service error (${response.status}):`, errorText);
      
      return res.status(response.status).json({ 
        message: 'Gagal memuat rekomendasi kolaboratif',
        error: errorText,
        data: []
      });
    }
    
    const data = await response.json();
    console.log(`[Collaborative] Successfully fetched ${Array.isArray(data) ? data.length : 0} recommendations`);
    
    // Pastikan response selalu dalam format array
    if (Array.isArray(data)) {
      res.json(data);
    } else if (data && Array.isArray(data.data)) {
      res.json(data.data);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('[Collaborative] Error fetching recommendation:', error.message);
    res.status(500).json({ 
      message: 'Gagal memuat rekomendasi kolaboratif',
      error: error.message,
      data: []
    });
  }
});

export default router;
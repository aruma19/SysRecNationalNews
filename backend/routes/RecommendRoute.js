import express from 'express';
import axios from 'axios';
const router = express.Router();

const RECOMMENDATION_SERVICE_URL = process.env.RECOMMENDATION_SERVICE_URL || 'http://127.0.0.1:6000';

// Rekomendasi berbasis konten (Content-Based Filtering)
router.get('/recommend/content/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const limit = req.query.limit || 3;
    
    console.log(`\n[Express → Python] Content-Based Request`);
    console.log(`  News ID: ${id}`);
    console.log(`  Limit: ${limit}`);
    console.log(`  Python Service URL: ${RECOMMENDATION_SERVICE_URL}`);
    
    // Forward Authorization header ke recommendation service
    const headers = {
      'Content-Type': 'application/json'
    };
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }
    
    const url = `${RECOMMENDATION_SERVICE_URL}/recommend/content/${id}`;
    console.log(`  Target URL: ${url}`);
    console.log(`  Headers:`, headers);
    
    // PERBAIKAN: Gunakan axios dengan timeout
    const response = await axios.get(url, {
      params: { limit },
      headers,
      timeout: 10000, // 10 seconds
      validateStatus: (status) => status < 600 // Accept all status codes
    });
    
    console.log(`  Response Status: ${response.status}`);
    
    if (response.status >= 400) {
      console.error(`[Express] Python service error (${response.status}):`, response.data);
      
      return res.status(response.status).json({ 
        message: 'Gagal memuat rekomendasi konten dari service Python',
        error: response.data,
        data: []
      });
    }
    
    const data = response.data;
    console.log(`[Express] Python response type:`, Array.isArray(data) ? 'array' : typeof data);
    console.log(`[Express] Python response sample:`, JSON.stringify(data).substring(0, 200));
    
    // Pastikan response selalu dalam format array
    let recommendations = [];
    if (Array.isArray(data)) {
      recommendations = data;
    } else if (data && Array.isArray(data.data)) {
      recommendations = data.data;
    } else if (data && Array.isArray(data.recommendations)) {
      recommendations = data.recommendations;
    }
    
    console.log(`[Express] Sending ${recommendations.length} recommendations to frontend\n`);
    
    // Kirim sebagai array langsung
    res.json(recommendations);
    
  } catch (error) {
    console.error('[Express] Content-Based Error:', error.message);
    
    // PERBAIKAN: Handle axios errors lebih detail
    let errorMessage = 'Gagal memuat rekomendasi konten';
    let errorDetail = error.message;
    let statusCode = 500;
    
    if (error.code === 'ECONNREFUSED') {
      errorMessage = 'Python recommendation service tidak dapat diakses';
      errorDetail = `Tidak dapat terhubung ke ${RECOMMENDATION_SERVICE_URL}. Pastikan service Python berjalan di port 6000.`;
      statusCode = 503;
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      errorMessage = 'Timeout connecting to recommendation service';
      errorDetail = 'Request timeout after 10 seconds';
      statusCode = 504;
    } else if (error.response) {
      // Python service responded with error
      errorMessage = 'Python service returned error';
      errorDetail = error.response.data;
      statusCode = error.response.status;
    }
    
    console.error('[Express] Error details:', {
      code: error.code,
      message: error.message,
      stack: error.stack?.split('\n')[0]
    });
    
    res.status(statusCode).json({ 
      message: errorMessage,
      error: errorDetail,
      errorCode: error.code,
      pythonServiceUrl: RECOMMENDATION_SERVICE_URL,
      data: []
    });
  }
});

// Rekomendasi berbasis kolaboratif (Collaborative Filtering)
router.get('/recommend/collab/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = req.query.limit || 6;
    
    console.log(`\n[Express → Python] Collaborative Request`);
    console.log(`  User ID: ${userId}`);
    console.log(`  Limit: ${limit}`);
    console.log(`  Python Service URL: ${RECOMMENDATION_SERVICE_URL}`);
    
    // Forward Authorization header ke recommendation service
    const headers = {
      'Content-Type': 'application/json'
    };
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }
    
    const url = `${RECOMMENDATION_SERVICE_URL}/recommend/collab/${userId}`;
    console.log(`  Target URL: ${url}`);
    
    // PERBAIKAN: Gunakan axios
    const response = await axios.get(url, {
      params: { limit },
      headers,
      timeout: 10000,
      validateStatus: (status) => status < 600
    });
    
    console.log(`  Response Status: ${response.status}`);
    
    if (response.status >= 400) {
      console.error(`[Express] Python service error (${response.status}):`, response.data);
      
      return res.status(response.status).json({ 
        message: 'Gagal memuat rekomendasi kolaboratif dari service Python',
        error: response.data,
        data: []
      });
    }
    
    const data = response.data;
    console.log(`[Express] Python response type:`, Array.isArray(data) ? 'array' : typeof data);
    
    // Pastikan response selalu dalam format array
    let recommendations = [];
    if (Array.isArray(data)) {
      recommendations = data;
    } else if (data && Array.isArray(data.data)) {
      recommendations = data.data;
    }
    
    console.log(`[Express] Sending ${recommendations.length} recommendations to frontend\n`);
    
    // Kirim sebagai array langsung
    res.json(recommendations);
    
  } catch (error) {
    console.error('[Express] Collaborative Error:', error.message);
    
    let errorMessage = 'Gagal memuat rekomendasi kolaboratif';
    let errorDetail = error.message;
    let statusCode = 500;
    
    if (error.code === 'ECONNREFUSED') {
      errorMessage = 'Python recommendation service tidak dapat diakses';
      errorDetail = `Tidak dapat terhubung ke ${RECOMMENDATION_SERVICE_URL}. Pastikan service Python berjalan di port 6000.`;
      statusCode = 503;
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      errorMessage = 'Timeout connecting to recommendation service';
      errorDetail = 'Request timeout after 10 seconds';
      statusCode = 504;
    } else if (error.response) {
      errorMessage = 'Python service returned error';
      errorDetail = error.response.data;
      statusCode = error.response.status;
    }
    
    res.status(statusCode).json({ 
      message: errorMessage,
      error: errorDetail,
      errorCode: error.code,
      pythonServiceUrl: RECOMMENDATION_SERVICE_URL,
      data: []
    });
  }
});

export default router;
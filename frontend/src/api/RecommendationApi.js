// src/api/RecommendationApi.js
import strictInstance from "../utils/axiosInstance";

// PERBAIKAN: Gunakan endpoint Express yang akan forward ke Python
export const getContentBasedRecommendations = async (newsId, limit = 3) => {
  try {
    console.log(`[API] Fetching content recommendations for news ${newsId}`);
    // Express endpoint yang forward ke Python
    const response = await strictInstance.get(`/recommend/content/${newsId}`, {
      params: { limit }
    });
    console.log(`[API] Got ${response.data?.length || 0} recommendations`);
    return response.data;
  } catch (error) {
    console.error("[API] Error in getContentBasedRecommendations:", error);
    throw error;
  }
};

export const getCollaborativeRecommendations = async (userId, limit = 6) => {
  try {
    console.log(`[API] Fetching collaborative recommendations for user ${userId}`);
    // Express endpoint yang forward ke Python
    const response = await strictInstance.get(`/recommend/collab/${userId}`, {
      params: { limit }
    });
    console.log(`[API] Got ${response.data?.length || 0} recommendations`);
    return response.data;
  } catch (error) {
    console.error("[API] Error in getCollaborativeRecommendations:", error);
    throw error;
  }
};
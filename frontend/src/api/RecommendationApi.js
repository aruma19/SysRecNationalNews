// src/api/RecommendationApi.js
import strictInstance from "../utils/axiosInstance";

export const getContentBasedRecommendations = async (newsId, limit = 6) => {
  try {
    const response = await strictInstance.get(`/recommend/content/${newsId}?limit=${limit}`);
    return response.data;
  } catch (error) {
    console.error("Error in getContentBasedRecommendations:", error);
    throw error;
  }
};

export const getCollaborativeRecommendations = async (userId, limit = 6) => {
  try {
    const response = await strictInstance.get(`/recommend/collab/${userId}?limit=${limit}`);
    return response.data;
  } catch (error) {
    console.error("Error in getCollaborativeRecommendations:", error);
    throw error;
  }
};
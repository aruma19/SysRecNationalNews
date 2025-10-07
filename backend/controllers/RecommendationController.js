import axios from "axios";

export const getRecommendations = async (req, res) => {
  try {
    const { query } = req.body;
    const response = await axios.post("http://127.0.0.1:5000/recommend", { query });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil rekomendasi", error: error.message });
  }
};

// import React, { useState, useEffect } from "react";
// import Swal from "sweetalert2";
// import { BASE_URL } from "../../utils";
// import { jwtDecode } from "jwt-decode";
// import strictInstance from "../../utils/axiosInstance";

// const Dashboard = () => {
//   const [newsList, setNewsList] = useState([]);
//   const [recommendedNews, setRecommendedNews] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [recommendLoading, setRecommendLoading] = useState(false);
//   const [searchTerm, setSearchTerm] = useState("");
//   const [categories, setCategories] = useState([]);
//   const [selectedCategory, setSelectedCategory] = useState("All");
//   const [isMobile, setIsMobile] = useState(false);
//   const [userId, setUserId] = useState(null);
//   const [showRecommended, setShowRecommended] = useState(false);

//   useEffect(() => {
//     const checkMobile = () => {
//       setIsMobile(window.innerWidth <= 768);
//     };

//     checkMobile();
//     window.addEventListener('resize', checkMobile);
//     return () => window.removeEventListener('resize', checkMobile);
//   }, []);

//   useEffect(() => {
//     const token = localStorage.getItem("accessToken");
    
//     if (token) {
//       try {
//         const decoded = jwtDecode(token);
//         console.log("Decoded token - User ID:", decoded.id);
//         setUserId(decoded.id);
//       } catch (err) {
//         console.error("Invalid token:", err);
//       }
//     }
    
//     fetchNews(token);
//     fetchCategories(token);
//   }, []);

//   useEffect(() => {
//     // Fetch collaborative recommendations ketika userId sudah ada dan user toggle ke rekomendasi
//     if (userId && showRecommended) {
//       console.log("User ID available, fetching collaborative recommendations for user:", userId);
//       fetchCollaborativeRecommendations();
//     }
//   }, [userId, showRecommended]);

//   const fetchNews = async (token) => {
//     setLoading(true);
//     try {
//       const response = await strictInstance.get("/news");
//       // Handle berbagai format response
//       const newsData = Array.isArray(response.data) ? response.data : response.data?.data || [];
//       setNewsList(newsData);
//     } catch (error) {
//       Swal.fire({
//         icon: "error",
//         title: "Gagal Memuat Berita",
//         text:
//           error.response?.data?.message ||
//           "Terjadi kesalahan saat mengambil data berita. Silakan coba lagi.",
//       });
//     }
//     setLoading(false);
//   };

//   const fetchCategories = async (token) => {
//     try {
//       const response = await strictInstance.get("/categories");
//       const categoryData = Array.isArray(response.data) ? response.data : response.data?.data || [];
//       setCategories(categoryData);
//     } catch (error) {
//       console.error("Gagal mengambil kategori berita", error);
//     }
//   };

//   const fetchCollaborativeRecommendations = async () => {
//     if (!userId) {
//       console.log("No user ID available yet");
//       return;
//     }
    
//     setRecommendLoading(true);
//     try {
//       console.log("=== COLLABORATIVE FILTERING DEBUG ===");
//       console.log(`User ID: ${userId}`);
//       console.log(`Request URL: /recommend/collab/${userId}?limit=6`);
      
//       const response = await strictInstance.get(`/recommend/collab/${userId}`, {
//         params: { limit: 6 },
//         timeout: 15000 // Tambah timeout
//       });
      
//       console.log("Raw response:", response);
//       console.log("Response status:", response.status);
//       console.log("Response data:", JSON.stringify(response.data, null, 2));
      
//       // Handle berbagai format response
//       let recData = [];
//       if (Array.isArray(response.data)) {
//         recData = response.data;
//         console.log("Format: Direct array");
//       } else if (response.data && Array.isArray(response.data.data)) {
//         recData = response.data.data;
//         console.log("Format: Nested data array");
//       } else if (response.data && Array.isArray(response.data.recommendations)) {
//         recData = response.data.recommendations;
//         console.log("Format: Nested recommendations array");
//       } else {
//         console.error("Unknown response format:", response.data);
//       }
      
//       console.log(`Extracted ${recData.length} recommendations`);
//       console.log("Recommendation IDs:", recData.map(r => r.id));
      
//       if (recData.length > 0) {
//         setRecommendedNews(recData);
//         console.log("✓ Collaborative recommendations loaded successfully");
//       } else {
//         console.warn("⚠ Empty recommendations received");
//         setRecommendedNews([]);
        
//         // Tampilkan pesan informatif ke user
//         Swal.fire({
//           icon: "info",
//           title: "Belum Ada Rekomendasi",
//           text: "Sistem belum dapat memberikan rekomendasi personal. Silakan like beberapa berita terlebih dahulu untuk mendapatkan rekomendasi yang lebih baik!",
//           confirmButtonText: "OK",
//           timer: 5000
//         });
//       }
      
//       console.log("=== END COLLABORATIVE DEBUG ===\n");
//     } catch (error) {
//       console.error("=== COLLABORATIVE FILTERING ERROR ===");
//       console.error("Error message:", error.message);
//       console.error("Error response:", error.response?.data);
//       console.error("Status code:", error.response?.status);
//       console.error("=== END ERROR DEBUG ===\n");
      
//       // Set empty array
//       setRecommendedNews([]);
      
//       // Tampilkan error yang lebih user-friendly
//       const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message;
      
//       Swal.fire({
//         icon: "warning",
//         title: "Gagal Memuat Rekomendasi",
//         html: `
//           <p>Tidak dapat memuat rekomendasi personal saat ini.</p>
//           <p style="font-size: 0.9em; color: #666;">
//             ${errorMsg === 'fetch failed' 
//               ? 'Service rekomendasi sedang tidak tersedia. Silakan coba lagi nanti.' 
//               : `Detail: ${errorMsg}`}
//           </p>
//           <p style="font-size: 0.85em; margin-top: 10px;">
//             💡 Tips: Pastikan Anda sudah menyukai beberapa berita untuk mendapatkan rekomendasi yang lebih baik.
//           </p>
//         `,
//         confirmButtonText: "OK",
//         timer: 8000
//       });
//     } finally {
//       setRecommendLoading(false);
//     }
//   };

//   const filteredNews = newsList.filter((news) => {
//     const searchLower = searchTerm.toLowerCase();

//     const formattedDate = new Date(news.iso_date)
//       .toLocaleDateString("id-ID", {
//         day: "numeric",
//         month: "long",
//         year: "numeric",
//         hour: "2-digit",
//         minute: "2-digit",
//       })
//       .toLowerCase();

//     const matchesSearch =
//       news.title?.toLowerCase().includes(searchLower) ||
//       news.author?.toLowerCase().includes(searchLower) ||
//       news.category?.category?.toLowerCase().includes(searchLower) ||
//       news.description?.toLowerCase().includes(searchLower) ||
//       formattedDate.includes(searchLower);

//     const matchesCategory =
//       selectedCategory === "All" || news.category?.category === selectedCategory;

//     return matchesSearch && matchesCategory;
//   });

//   const displayNews = showRecommended ? recommendedNews : filteredNews;

//   return (
//     <div
//       style={{
//         minHeight: "100vh",
//         backgroundColor: "#f4f6fb",
//         padding: isMobile ? "80px 1rem 2rem 1rem" : "2rem 1rem 2rem 250px",
//         display: "flex",
//         flexDirection: "column",
//         alignItems: "center",
//         width: "100%",
//         boxSizing: "border-box",
//         transition: "padding 0.3s ease",
//       }}
//     >
//       <div
//         style={{
//           width: "100%",
//           maxWidth: isMobile ? "100%" : "900px",
//           backgroundColor: "#fff",
//           borderRadius: isMobile ? "8px" : "12px",
//           padding: isMobile ? "1rem" : "1.5rem 3rem 1.5rem 2rem",
//           boxShadow: "0 10px 25px rgba(30, 64, 175, 0.1)",
//           boxSizing: "border-box",
//         }}
//       >
//         <h2
//           style={{
//             fontWeight: "700",
//             color: "#1e40af",
//             marginBottom: "1.5rem",
//             fontSize: isMobile ? "1.5rem" : "1.75rem",
//             textAlign: "center",
//             fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//           }}
//         >
//           📰 {showRecommended ? "Rekomendasi Untuk Anda (Collaborative Filtering)" : "Berita Terbaru"}
//         </h2>

//         {/* Toggle Button untuk Recommendations */}
//         <div style={{ marginBottom: "1.5rem", textAlign: "center" }}>
//           <button
//             onClick={() => setShowRecommended(!showRecommended)}
//             style={{
//               padding: "0.75rem 1.5rem",
//               backgroundColor: showRecommended ? "#1e40af" : "#ffffff",
//               color: showRecommended ? "#ffffff" : "#1e40af",
//               border: "2px solid #1e40af",
//               borderRadius: "25px",
//               fontSize: "1rem",
//               fontWeight: "600",
//               cursor: "pointer",
//               transition: "all 0.3s ease",
//               fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//             }}
//             onMouseEnter={(e) => {
//               if (!showRecommended) {
//                 e.target.style.backgroundColor = "#1e40af";
//                 e.target.style.color = "#ffffff";
//               }
//             }}
//             onMouseLeave={(e) => {
//               if (!showRecommended) {
//                 e.target.style.backgroundColor = "#ffffff";
//                 e.target.style.color = "#1e40af";
//               }
//             }}
//           >
//             {showRecommended ? "📋 Lihat Semua Berita" : "✨ Lihat Rekomendasi"}
//           </button>
//         </div>

//         {/* Filter Bar - Only show when not showing recommendations */}
//         {!showRecommended && (
//           <div
//             style={{
//               display: "flex",
//               flexDirection: isMobile ? "column" : "row",
//               gap: isMobile ? "1rem" : "1.5rem",
//               marginBottom: "1.8rem",
//               alignItems: isMobile ? "stretch" : "center",
//             }}
//           >
//             <div style={{ flex: isMobile ? "1" : "2" }}>
//               <input
//                 type="text"
//                 placeholder="🔍 Cari Berita berdasarkan judul, deskripsi, tanggal"
//                 value={searchTerm}
//                 onChange={(e) => setSearchTerm(e.target.value)}
//                 style={{
//                   width: "100%",
//                   borderRadius: "25px",
//                   border: "1.5px solid #a5b4fc",
//                   padding: isMobile ? "0.8rem 1.25rem" : "0.65rem 1.25rem",
//                   fontSize: isMobile ? "1rem" : "1rem",
//                   boxShadow: "0 3px 8px rgba(30, 64, 175, 0.1)",
//                   transition: "border-color 0.3s ease",
//                   fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                   boxSizing: "border-box",
//                   outline: "none",
//                 }}
//                 onFocus={(e) => (e.target.style.borderColor = "#1e40af")}
//                 onBlur={(e) => (e.target.style.borderColor = "#a5b4fc")}
//               />
//             </div>
//             <div style={{ flex: isMobile ? "1" : "1" }}>
//               <select
//                 value={selectedCategory}
//                 onChange={(e) => setSelectedCategory(e.target.value)}
//                 style={{
//                   width: "100%",
//                   borderRadius: "25px",
//                   padding: isMobile ? "0.8rem 1.25rem" : "0.65rem 1.25rem",
//                   fontSize: isMobile ? "1rem" : "1rem",
//                   border: "1.5px solid #a5b4fc",
//                   outline: "none",
//                   cursor: "pointer",
//                   backgroundColor: "white",
//                   fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                   color: "#1e40af",
//                   fontWeight: "600",
//                   boxShadow: "0 3px 8px rgba(30, 64, 175, 0.1)",
//                   boxSizing: "border-box",
//                   appearance: "none",
//                   backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`,
//                   backgroundPosition: "right 0.5rem center",
//                   backgroundRepeat: "no-repeat",
//                   backgroundSize: "1.5em 1.5em",
//                 }}
//               >
//                 <option value="All">Semua Kategori</option>
//                 {categories.map((cat) => (
//                   <option key={cat.id} value={cat.category}>
//                     {cat.category}
//                   </option>
//                 ))}
//               </select>
//             </div>
//           </div>
//         )}

//         {/* Info box for recommendations */}
//         {showRecommended && (
//           <div
//             style={{
//               backgroundColor: "#e0e7ff",
//               padding: "1rem",
//               borderRadius: "12px",
//               marginBottom: "1.5rem",
//               border: "1px solid #a5b4fc",
//             }}
//           >
//             <p
//               style={{
//                 margin: 0,
//                 color: "#1e40af",
//                 fontSize: "0.95rem",
//                 fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                 textAlign: "center",
//               }}
//             >
//               💡 Rekomendasi ini dibuat berdasarkan preferensi berita yang Anda sukai menggunakan Collaborative Filtering
//             </p>
//           </div>
//         )}

//         {/* Loading State */}
//         {((loading && !showRecommended) || (recommendLoading && showRecommended)) && (
//           <div style={{ textAlign: "center", marginTop: "2rem" }}>
//             <div
//               style={{
//                 display: "inline-block",
//                 padding: "0.8rem 2rem",
//                 backgroundColor: "#1e40af",
//                 color: "white",
//                 borderRadius: "25px",
//                 fontWeight: "600",
//                 fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                 fontSize: isMobile ? "0.9rem" : "1rem",
//               }}
//             >
//               {showRecommended ? "Memuat rekomendasi..." : "Memuat data berita..."}
//             </div>
//           </div>
//         )}

//         {/* Empty State */}
//         {!loading && !recommendLoading && displayNews.length === 0 && (
//           <p
//             style={{
//               textAlign: "center",
//               color: "#6b7280",
//               fontStyle: "italic",
//               fontSize: isMobile ? "1rem" : "1.1rem",
//               marginTop: "3rem",
//               fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//             }}
//           >
//             {showRecommended 
//               ? "Belum ada rekomendasi. Cobalah menyukai beberapa berita untuk mendapatkan rekomendasi yang lebih personal!"
//               : "Tidak ditemukan berita yang sesuai dengan kriteria pencarian Anda."}
//           </p>
//         )}

//         {/* News Cards - Responsive Grid */}
//         <div
//           style={{
//             display: "grid",
//             gridTemplateColumns: isMobile 
//               ? "1fr" 
//               : "repeat(3, 1fr)",
//             gap: isMobile ? "1rem" : "1.5rem",
//             marginTop: "1.5rem",
//           }}
//         >
//           {displayNews.map((news) => (
//             <a
//               key={news.id}
//               href={`/detail/${news.id}`}
//               style={{
//                 textDecoration: "none",
//                 color: "inherit",
//                 borderRadius: "12px",
//                 boxShadow: "0 8px 16px rgba(30, 64, 175, 0.1)",
//                 transition: "transform 0.3s ease, box-shadow 0.3s ease",
//                 display: "flex",
//                 flexDirection: "column",
//                 overflow: "hidden",
//                 cursor: "pointer",
//                 backgroundColor: "#ffffff",
//               }}
//               onMouseEnter={(e) => {
//                 if (!isMobile) {
//                   e.currentTarget.style.transform = "translateY(-6px)";
//                   e.currentTarget.style.boxShadow = "0 16px 32px rgba(30, 64, 175, 0.15)";
//                 }
//               }}
//               onMouseLeave={(e) => {
//                 if (!isMobile) {
//                   e.currentTarget.style.transform = "translateY(0)";
//                   e.currentTarget.style.boxShadow = "0 8px 16px rgba(30, 64, 175, 0.1)";
//                 }
//               }}
//             >
//               {news.image_small && (
//                 <div style={{ flexShrink: 0 }}>
//                   <img
//                     src={news.image_small}
//                     alt={news.title}
//                     style={{
//                       objectFit: "cover",
//                       width: "100%",
//                       height: isMobile ? "180px" : "150px",
//                       borderTopLeftRadius: "12px",
//                       borderTopRightRadius: "12px",
//                     }}
//                   />
//                 </div>
//               )}
//               <div style={{ flexGrow: 1, padding: isMobile ? "1.2rem" : "1rem" }}>
//                 <h3
//                   style={{
//                     color: "#1e40af",
//                     fontSize: isMobile ? "1.1rem" : "1.15rem",
//                     marginBottom: "0.8rem",
//                     fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                     fontWeight: "600",
//                     lineHeight: "1.4",
//                     margin: "0 0 0.8rem 0",
//                   }}
//                 >
//                   {news.title}
//                 </h3>
//                 <p
//                   style={{
//                     color: "#4b5563",
//                     fontSize: isMobile ? "0.85rem" : "0.9rem",
//                     fontWeight: "600",
//                     fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                     marginBottom: "0.6rem",
//                   }}
//                 >
//                   {news.author || "Admin"} &nbsp;&bull;&nbsp;{" "}
//                   {news.category?.category || "Umum"}
//                 </p>
//                 <p
//                   style={{
//                     color: "#6b7280",
//                     fontSize: isMobile ? "0.8rem" : "0.85rem",
//                     fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
//                     margin: 0,
//                   }}
//                 >
//                   {new Date(news.iso_date).toLocaleDateString("id-ID", {
//                     day: "numeric",
//                     month: "long",
//                     year: "numeric",
//                     hour: "2-digit",
//                     minute: "2-digit",
//                   })}
//                 </p>
//               </div>
//             </a>
//           ))}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Dashboard;

import React, { useState, useEffect } from "react";
import Swal from "sweetalert2";
import { BASE_URL } from "../../utils";
import { jwtDecode } from "jwt-decode";
import strictInstance from "../../utils/axiosInstance";

const Dashboard = () => {
  const [newsList, setNewsList] = useState([]);
  const [recommendedNews, setRecommendedNews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [recommendLoading, setRecommendLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [isMobile, setIsMobile] = useState(false);
  const [userId, setUserId] = useState(null);
  const [showRecommended, setShowRecommended] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    
    if (token) {
      try {
        const decoded = jwtDecode(token);
        console.log("✓ Decoded token - User ID:", decoded.id);
        setUserId(decoded.id);
      } catch (err) {
        console.error("✗ Invalid token:", err);
      }
    }
    
    fetchNews(token);
    fetchCategories(token);
  }, []);

  useEffect(() => {
    // Fetch collaborative recommendations ketika userId sudah ada dan user toggle ke rekomendasi
    if (userId && showRecommended) {
      console.log("✓ User ID available, fetching collaborative recommendations for user:", userId);
      fetchCollaborativeRecommendations();
    }
  }, [userId, showRecommended]);

  const fetchNews = async (token) => {
    setLoading(true);
    try {
      const response = await strictInstance.get("/news");
      const newsData = Array.isArray(response.data) ? response.data : response.data?.data || [];
      console.log(`✓ Fetched ${newsData.length} news items`);
      setNewsList(newsData);
    } catch (error) {
      console.error("✗ Error fetching news:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Berita",
        text: error.response?.data?.message || "Terjadi kesalahan saat mengambil data berita.",
      });
    }
    setLoading(false);
  };

  const fetchCategories = async (token) => {
    try {
      const response = await strictInstance.get("/categories");
      const categoryData = Array.isArray(response.data) ? response.data : response.data?.data || [];
      setCategories(categoryData);
    } catch (error) {
      console.error("✗ Error fetching categories:", error);
    }
  };

  const fetchCollaborativeRecommendations = async () => {
    if (!userId) {
      console.log("⚠ No user ID available yet");
      return;
    }
    
    setRecommendLoading(true);
    console.log("=== COLLABORATIVE FILTERING DEBUG START ===");
    
    try {
      const limit = 6;
      const url = `/recommend/collab/${userId}`;
      
      console.log(`📍 Request Details:
        - User ID: ${userId}
        - URL: ${url}
        - Limit: ${limit}
        - Base URL: ${strictInstance.defaults.baseURL || 'default'}
      `);
      
      const response = await strictInstance.get(url, {
        params: { limit },
        timeout: 15000
      });
      
      console.log("📦 Raw Response:", {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        dataType: Array.isArray(response.data) ? 'array' : typeof response.data
      });
      
      // Extract recommendations dengan berbagai kemungkinan format
      let recData = [];
      
      if (Array.isArray(response.data)) {
        recData = response.data;
        console.log("✓ Format: Direct array");
      } else if (response.data && typeof response.data === 'object') {
        if (Array.isArray(response.data.data)) {
          recData = response.data.data;
          console.log("✓ Format: Nested data array");
        } else if (Array.isArray(response.data.recommendations)) {
          recData = response.data.recommendations;
          console.log("✓ Format: Nested recommendations array");
        } else {
          console.error("✗ Unknown response format:", response.data);
        }
      }
      
      console.log(`📊 Extracted ${recData.length} recommendations`);
      
      if (recData.length > 0) {
        console.log("✓ Recommendation IDs:", recData.map(r => r.id));
        console.log("✓ First recommendation:", recData[0]);
        setRecommendedNews(recData);
        
        Swal.fire({
          icon: "success",
          title: "Rekomendasi Berhasil Dimuat!",
          text: `${recData.length} berita rekomendasi ditemukan`,
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        console.warn("⚠ Empty recommendations received");
        setRecommendedNews([]);
        
        Swal.fire({
          icon: "info",
          title: "Belum Ada Rekomendasi",
          html: `
            <p>Sistem belum dapat memberikan rekomendasi personal.</p>
            <p style="margin-top: 10px;">💡 <strong>Tips:</strong></p>
            <ul style="text-align: left; font-size: 0.9em;">
              <li>Suka beberapa berita terlebih dahulu</li>
              <li>Minimal 3-5 berita untuk hasil terbaik</li>
              <li>Coba lagi setelah menyukai berita</li>
            </ul>
          `,
          confirmButtonText: "Mengerti"
        });
      }
      
    } catch (error) {
      console.error("=== COLLABORATIVE FILTERING ERROR ===");
      console.error("Error details:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText
      });
      
      setRecommendedNews([]);
      
      // Determine error type for better user message
      let errorTitle = "Gagal Memuat Rekomendasi";
      let errorMessage = "";
      
      if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        errorMessage = "Request timeout. Service rekomendasi lambat merespons.";
      } else if (error.response?.status === 404) {
        errorMessage = "Endpoint rekomendasi tidak ditemukan. Periksa konfigurasi server.";
      } else if (error.response?.status === 500) {
        errorMessage = "Server error pada service rekomendasi.";
      } else if (error.message.includes('fetch failed') || error.message.includes('Network Error')) {
        errorMessage = "Service rekomendasi tidak dapat dijangkau. Pastikan server Python Flask berjalan.";
      } else {
        errorMessage = error.response?.data?.message || error.response?.data?.error || error.message;
      }
      
      Swal.fire({
        icon: "error",
        title: errorTitle,
        html: `
          <p>${errorMessage}</p>
          <div style="margin-top: 15px; padding: 10px; background: #f3f4f6; border-radius: 8px; font-size: 0.85em;">
            <strong>Debug Info:</strong><br/>
            User ID: ${userId}<br/>
            Status: ${error.response?.status || 'N/A'}<br/>
            Message: ${error.message}
          </div>
          <p style="margin-top: 10px; font-size: 0.9em;">
            💡 Coba refresh halaman atau hubungi administrator
          </p>
        `,
        confirmButtonText: "OK"
      });
    } finally {
      setRecommendLoading(false);
      console.log("=== COLLABORATIVE FILTERING DEBUG END ===\n");
    }
  };

  const filteredNews = newsList.filter((news) => {
    const searchLower = searchTerm.toLowerCase();

    const formattedDate = new Date(news.iso_date)
      .toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      .toLowerCase();

    const matchesSearch =
      news.title?.toLowerCase().includes(searchLower) ||
      news.author?.toLowerCase().includes(searchLower) ||
      news.category?.category?.toLowerCase().includes(searchLower) ||
      news.description?.toLowerCase().includes(searchLower) ||
      formattedDate.includes(searchLower);

    const matchesCategory =
      selectedCategory === "All" || news.category?.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const displayNews = showRecommended ? recommendedNews : filteredNews;

  // Debug log untuk memantau state
  useEffect(() => {
    console.log("📊 Current State:", {
      showRecommended,
      recommendedNewsCount: recommendedNews.length,
      newsListCount: newsList.length,
      displayNewsCount: displayNews.length,
      userId
    });
  }, [showRecommended, recommendedNews, newsList, displayNews, userId]);

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f4f6fb",
        padding: isMobile ? "80px 1rem 2rem 1rem" : "2rem 1rem 2rem 250px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: "100%",
        boxSizing: "border-box",
        transition: "padding 0.3s ease",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: isMobile ? "100%" : "900px",
          backgroundColor: "#fff",
          borderRadius: isMobile ? "8px" : "12px",
          padding: isMobile ? "1rem" : "1.5rem 3rem 1.5rem 2rem",
          boxShadow: "0 10px 25px rgba(30, 64, 175, 0.1)",
          boxSizing: "border-box",
        }}
      >
        <h2
          style={{
            fontWeight: "700",
            color: "#1e40af",
            marginBottom: "1.5rem",
            fontSize: isMobile ? "1.5rem" : "1.75rem",
            textAlign: "center",
            fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
          }}
        >
          📰 {showRecommended ? "Rekomendasi Untuk Anda (Collaborative Filtering)" : "Berita Terbaru"}
        </h2>

        {/* Toggle Button untuk Recommendations */}
        <div style={{ marginBottom: "1.5rem", textAlign: "center" }}>
          <button
            onClick={() => {
              console.log(`🔄 Toggle recommendations: ${!showRecommended}`);
              setShowRecommended(!showRecommended);
            }}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: showRecommended ? "#1e40af" : "#ffffff",
              color: showRecommended ? "#ffffff" : "#1e40af",
              border: "2px solid #1e40af",
              borderRadius: "25px",
              fontSize: "1rem",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.3s ease",
              fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
            }}
            onMouseEnter={(e) => {
              if (!showRecommended) {
                e.target.style.backgroundColor = "#1e40af";
                e.target.style.color = "#ffffff";
              }
            }}
            onMouseLeave={(e) => {
              if (!showRecommended) {
                e.target.style.backgroundColor = "#ffffff";
                e.target.style.color = "#1e40af";
              }
            }}
          >
            {showRecommended ? "📋 Lihat Semua Berita" : "✨ Lihat Rekomendasi"}
          </button>
        </div>

        {/* Filter Bar - Only show when not showing recommendations */}
        {!showRecommended && (
          <div
            style={{
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
              gap: isMobile ? "1rem" : "1.5rem",
              marginBottom: "1.8rem",
              alignItems: isMobile ? "stretch" : "center",
            }}
          >
            <div style={{ flex: isMobile ? "1" : "2" }}>
              <input
                type="text"
                placeholder="🔍 Cari Berita berdasarkan judul, deskripsi, tanggal"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: "100%",
                  borderRadius: "25px",
                  border: "1.5px solid #a5b4fc",
                  padding: isMobile ? "0.8rem 1.25rem" : "0.65rem 1.25rem",
                  fontSize: isMobile ? "1rem" : "1rem",
                  boxShadow: "0 3px 8px rgba(30, 64, 175, 0.1)",
                  transition: "border-color 0.3s ease",
                  fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                  boxSizing: "border-box",
                  outline: "none",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#1e40af")}
                onBlur={(e) => (e.target.style.borderColor = "#a5b4fc")}
              />
            </div>
            <div style={{ flex: isMobile ? "1" : "1" }}>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={{
                  width: "100%",
                  borderRadius: "25px",
                  padding: isMobile ? "0.8rem 1.25rem" : "0.65rem 1.25rem",
                  fontSize: isMobile ? "1rem" : "1rem",
                  border: "1.5px solid #a5b4fc",
                  outline: "none",
                  cursor: "pointer",
                  backgroundColor: "white",
                  fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                  color: "#1e40af",
                  fontWeight: "600",
                  boxShadow: "0 3px 8px rgba(30, 64, 175, 0.1)",
                  boxSizing: "border-box",
                  appearance: "none",
                  backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`,
                  backgroundPosition: "right 0.5rem center",
                  backgroundRepeat: "no-repeat",
                  backgroundSize: "1.5em 1.5em",
                }}
              >
                <option value="All">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.category}>
                    {cat.category}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Info box for recommendations */}
        {showRecommended && (
          <div
            style={{
              backgroundColor: "#e0e7ff",
              padding: "1rem",
              borderRadius: "12px",
              marginBottom: "1.5rem",
              border: "1px solid #a5b4fc",
            }}
          >
            <p
              style={{
                margin: 0,
                color: "#1e40af",
                fontSize: "0.95rem",
                fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                textAlign: "center",
              }}
            >
              💡 Rekomendasi ini dibuat berdasarkan preferensi berita yang Anda sukai menggunakan Collaborative Filtering
            </p>
          </div>
        )}

        {/* Loading State */}
        {((loading && !showRecommended) || (recommendLoading && showRecommended)) && (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <div
              style={{
                display: "inline-block",
                padding: "0.8rem 2rem",
                backgroundColor: "#1e40af",
                color: "white",
                borderRadius: "25px",
                fontWeight: "600",
                fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                fontSize: isMobile ? "0.9rem" : "1rem",
              }}
            >
              {showRecommended ? "⏳ Memuat rekomendasi..." : "⏳ Memuat data berita..."}
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && !recommendLoading && displayNews.length === 0 && (
          <div style={{ textAlign: "center", marginTop: "3rem", padding: "2rem" }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>
              {showRecommended ? "🤔" : "🔍"}
            </div>
            <p
              style={{
                color: "#6b7280",
                fontSize: isMobile ? "1rem" : "1.1rem",
                fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                marginBottom: "1rem"
              }}
            >
              {showRecommended 
                ? "Belum ada rekomendasi tersedia"
                : "Tidak ditemukan berita yang sesuai"}
            </p>
            {showRecommended && (
              <p style={{ 
                fontSize: "0.9rem", 
                color: "#9ca3af",
                fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
              }}>
                Cobalah menyukai beberapa berita terlebih dahulu untuk mendapatkan rekomendasi yang lebih personal!
              </p>
            )}
          </div>
        )}

        {/* News Cards - Responsive Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobile 
              ? "1fr" 
              : "repeat(3, 1fr)",
            gap: isMobile ? "1rem" : "1.5rem",
            marginTop: "1.5rem",
          }}
        >
          {displayNews.map((news) => (
            <a
              key={news.id}
              href={`/detail/${news.id}`}
              style={{
                textDecoration: "none",
                color: "inherit",
                borderRadius: "12px",
                boxShadow: "0 8px 16px rgba(30, 64, 175, 0.1)",
                transition: "transform 0.3s ease, box-shadow 0.3s ease",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                cursor: "pointer",
                backgroundColor: "#ffffff",
              }}
              onMouseEnter={(e) => {
                if (!isMobile) {
                  e.currentTarget.style.transform = "translateY(-6px)";
                  e.currentTarget.style.boxShadow = "0 16px 32px rgba(30, 64, 175, 0.15)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isMobile) {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 8px 16px rgba(30, 64, 175, 0.1)";
                }
              }}
            >
              {news.image_small && (
                <div style={{ flexShrink: 0 }}>
                  <img
                    src={news.image_small}
                    alt={news.title}
                    style={{
                      objectFit: "cover",
                      width: "100%",
                      height: isMobile ? "180px" : "150px",
                      borderTopLeftRadius: "12px",
                      borderTopRightRadius: "12px",
                    }}
                  />
                </div>
              )}
              <div style={{ flexGrow: 1, padding: isMobile ? "1.2rem" : "1rem" }}>
                <h3
                  style={{
                    color: "#1e40af",
                    fontSize: isMobile ? "1.1rem" : "1.15rem",
                    marginBottom: "0.8rem",
                    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                    fontWeight: "600",
                    lineHeight: "1.4",
                    margin: "0 0 0.8rem 0",
                  }}
                >
                  {news.title}
                </h3>
                <p
                  style={{
                    color: "#4b5563",
                    fontSize: isMobile ? "0.85rem" : "0.9rem",
                    fontWeight: "600",
                    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                    marginBottom: "0.6rem",
                  }}
                >
                  {news.author || "Admin"} &nbsp;&bull;&nbsp;{" "}
                  {news.category?.category || "Umum"}
                </p>
                <p
                  style={{
                    color: "#6b7280",
                    fontSize: isMobile ? "0.8rem" : "0.85rem",
                    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
                    margin: 0,
                  }}
                >
                  {new Date(news.iso_date).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
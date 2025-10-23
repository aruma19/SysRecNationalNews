# import os
# import math
# import json
# from typing import List
# from flask import Flask, request, jsonify
# from flask_cors import CORS
# import requests
# import numpy as np
# import pandas as pd
# from sklearn.feature_extraction.text import TfidfVectorizer
# from sklearn.metrics.pairwise import linear_kernel

# # Konfigurasi
# EXPRESS_BASE_URL = os.environ.get("EXPRESS_BASE_URL", "http://localhost:5004")
# PORT = int(os.environ.get("PORT", 6000))

# app = Flask(__name__)
# CORS(app, supports_credentials=True, origins="*")

# # ---------- Utility ----------

# def get_auth_token():
#     """Ambil token dari request header yang diteruskan dari client"""
#     auth_header = request.headers.get('Authorization')
#     return auth_header if auth_header else None

# def fetch_news_from_express():
#     """
#     Mengambil semua berita dari backend Express.
#     """
#     try:
#         headers = {}
#         token = get_auth_token()
#         if token:
#             headers['Authorization'] = token
        
#         url = f"{EXPRESS_BASE_URL}/news"
#         app.logger.info(f"Fetching news from: {url}")
        
#         resp = requests.get(url, headers=headers, timeout=10)
#         resp.raise_for_status()
#         data = resp.json()
        
#         # Handle jika response adalah object dengan property 'data'
#         if isinstance(data, dict) and 'data' in data:
#             result = data['data']
#         else:
#             result = data
            
#         app.logger.info(f"Successfully fetched {len(result) if isinstance(result, list) else 0} news items")
#         return result
#     except requests.exceptions.ConnectionError as e:
#         app.logger.error(f"Connection error to Express backend: {e}")
#         return []
#     except requests.exceptions.Timeout as e:
#         app.logger.error(f"Timeout connecting to Express backend: {e}")
#         return []
#     except Exception as e:
#         app.logger.error(f"Gagal ambil news dari express: {e}")
#         return []

# def fetch_likes_from_express():
#     """
#     Mengambil history likes dari Express.
#     """
#     try:
#         headers = {}
#         token = get_auth_token()
#         if token:
#             headers['Authorization'] = token
        
#         url = f"{EXPRESS_BASE_URL}/likes"
#         app.logger.info(f"Fetching likes from: {url}")
            
#         resp = requests.get(url, headers=headers, timeout=10)
#         resp.raise_for_status()
#         data = resp.json()
        
#         # Handle jika response adalah object dengan property 'data'
#         if isinstance(data, dict) and 'data' in data:
#             result = data['data']
#         else:
#             result = data
            
#         app.logger.info(f"Successfully fetched {len(result) if isinstance(result, list) else 0} likes")
#         return result
#     except requests.exceptions.ConnectionError as e:
#         app.logger.error(f"Connection error to Express backend: {e}")
#         return []
#     except requests.exceptions.Timeout as e:
#         app.logger.error(f"Timeout connecting to Express backend: {e}")
#         return []
#     except Exception as e:
#         app.logger.error(f"Gagal ambil likes dari express: {e}")
#         return []

# # ---------- Content-based Recommendation ----------
# def recommend_by_content(all_news: List[dict], target_id: int, limit: int = 5):
#     """
#     all_news: list of dicts with keys id, title, content (strings)
#     returns: list of recommended news ids in descending score
#     """
#     if not all_news:
#         app.logger.warning("No news data available for content-based filtering")
#         return []

#     try:
#         df = pd.DataFrame(all_news)
        
#         # Pastikan kolom yang diperlukan ada
#         if 'id' not in df.columns:
#             app.logger.error("News data missing 'id' column")
#             return []
        
#         # combine title + content as the document
#         df['doc'] = df.apply(
#             lambda r: (str(r.get('title', '')) + ' ' +
#                       str(r.get('description', ''))).strip(), 
#             axis=1
#         )
        
#         # if target not in df return empty
#         if target_id not in df['id'].values:
#             app.logger.warning(f"News ID {target_id} tidak ditemukan dalam dataset")
#             return []

#         # Vectorize
#         tfidf = TfidfVectorizer(stop_words='english', max_features=5000)
#         tfidf_matrix = tfidf.fit_transform(df['doc'].fillna(''))
        
#         # cosine via linear_kernel (faster)
#         cosine_sim = linear_kernel(tfidf_matrix, tfidf_matrix)

#         # index mapping
#         indices = pd.Series(df.index, index=df['id'])

#         idx = indices[target_id]
#         sim_scores = list(enumerate(cosine_sim[idx]))
        
#         # exclude itself
#         sim_scores = [(i, score) for i, score in sim_scores if i != idx]
#         sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)
        
#         rec_indices = [i for i, s in sim_scores[:limit]]
#         rec_ids = df.iloc[rec_indices]['id'].tolist()
        
#         app.logger.info(f"Content-based recommendations for news {target_id}: {rec_ids}")
#         return rec_ids
#     except Exception as e:
#         app.logger.error(f"Error in recommend_by_content: {e}")
#         return []

# # ---------- Collaborative (item-based using likes) ----------
# def recommend_by_collab(likes: List[dict], user_id: int, all_news_ids: List[int], limit: int = 5):
#     """
#     likes: list of { userId, newsId }
#     user_id: int
#     all_news_ids: list of available news ids
#     return list of recommended news ids
#     """
#     if not likes:
#         app.logger.warning("No likes data available, using popularity-based fallback")
#         # fallback: return top news ids (first ones)
#         return all_news_ids[:limit]

#     try:
#         df_likes = pd.DataFrame(likes)
        
#         # Pastikan kolom yang diperlukan ada
#         if 'userId' not in df_likes.columns or 'newsId' not in df_likes.columns:
#             app.logger.error("Likes data missing required columns")
#             return all_news_ids[:limit]
        
#         # ensure types
#         df_likes['userId'] = df_likes['userId'].astype(int)
#         df_likes['newsId'] = df_likes['newsId'].astype(int)
#         int_user = int(user_id)

#         # pivot: rows newsId, cols userId -> binary
#         pivot = pd.crosstab(df_likes['newsId'], df_likes['userId'])
        
#         # ensure all news exist
#         for nid in all_news_ids:
#             if nid not in pivot.index:
#                 pivot.loc[nid] = 0
#         pivot = pivot.sort_index()

#         # if user has no likes -> fallback to popularity
#         if int_user not in pivot.columns or pivot[int_user].sum() == 0:
#             app.logger.info(f"User {int_user} belum memiliki likes, menggunakan popularity-based")
#             pop = df_likes['newsId'].value_counts().index.tolist()
#             result = [int(x) for x in pop[:limit]]
#             app.logger.info(f"Popularity-based recommendations: {result}")
#             return result

#         user_liked = pivot[pivot[int_user] == 1].index.tolist()
#         app.logger.info(f"User {int_user} has liked {len(user_liked)} news items")

#         # item-based: compute similarity of candidate item to user's liked items
#         # vectorize rows
#         mat = pivot.values.astype(float)
        
#         # normalize
#         norms = np.linalg.norm(mat, axis=1)
#         # avoid zero-division
#         norms[norms == 0] = 1.0
#         mat_norm = mat / norms[:, None]

#         idx_map = {nid: i for i, nid in enumerate(pivot.index)}
#         liked_idx = [idx_map[nid] for nid in user_liked]

#         scores = {}
#         all_indices = list(range(mat_norm.shape[0]))
        
#         for j in all_indices:
#             nid = pivot.index[j]
#             if nid in user_liked:
#                 continue
#             # compute average cosine sim to liked items
#             sims = []
#             for li in liked_idx:
#                 sims.append(np.dot(mat_norm[j], mat_norm[li]))
#             avg = float(np.mean(sims)) if sims else 0.0
#             scores[nid] = avg

#         # sort by score
#         sorted_nids = sorted(scores.items(), key=lambda x: x[1], reverse=True)
#         rec_ids = [int(nid) for nid, scr in sorted_nids[:limit]]
        
#         app.logger.info(f"Collaborative recommendations for user {user_id}: {rec_ids}")
#         return rec_ids
#     except Exception as e:
#         app.logger.error(f"Error in recommend_by_collab: {e}")
#         return all_news_ids[:limit]

# # ---------- Endpoints ----------

# @app.route("/health", methods=["GET"])
# def health():
#     return jsonify({
#         "status": "ok", 
#         "service": "recommendation", 
#         "express_base": EXPRESS_BASE_URL,
#         "port": PORT
#     })

# @app.route("/recommend/content/<int:news_id>", methods=["GET"])
# def rec_content(news_id):
#     """
#     Query params: limit (optional)
#     Merekomendasikan berita berdasarkan kesamaan konten dengan berita news_id
#     """
#     try:
#         limit = int(request.args.get("limit", 5))
        
#         app.logger.info(f"Content-based recommendation request for news_id={news_id}, limit={limit}")
        
#         # Fetch semua berita dari Express
#         all_news = fetch_news_from_express()
        
#         if not all_news:
#             app.logger.warning("No news available from Express backend")
#             return jsonify({
#                 "error": "Tidak ada berita tersedia", 
#                 "data": []
#             }), 404
        
#         # Dapatkan rekomendasi IDs
#         rec_ids = recommend_by_content(all_news, news_id, limit)
        
#         if not rec_ids:
#             app.logger.info("No recommendations found")
#             return jsonify({
#                 "message": "Tidak ada rekomendasi ditemukan", 
#                 "data": []
#             }), 200
        
#         # Fetch detail berita yang direkomendasikan
#         token = get_auth_token()
#         headers = {}
#         if token:
#             headers['Authorization'] = token
        
#         results = []
#         for nid in rec_ids:
#             try:
#                 r = requests.get(
#                     f"{EXPRESS_BASE_URL}/news/{nid}", 
#                     headers=headers, 
#                     timeout=5
#                 )
#                 if r.ok:
#                     results.append(r.json())
#             except Exception as e:
#                 app.logger.error(f"Gagal fetch news {nid}: {e}")
#                 continue
        
#         app.logger.info(f"Returning {len(results)} content-based recommendations")
#         return jsonify(results)
    
#     except Exception as e:
#         app.logger.error(f"Error di rec_content: {e}", exc_info=True)
#         return jsonify({"error": str(e), "data": []}), 500

# @app.route("/recommend/collab/<int:user_id>", methods=["GET"])
# def rec_collab(user_id):
#     """
#     Query params: limit (optional)
#     Merekomendasikan berita untuk user_id berdasarkan collaborative filtering
#     """
#     try:
#         limit = int(request.args.get("limit", 5))
        
#         app.logger.info(f"Collaborative recommendation request for user_id={user_id}, limit={limit}")
        
#         # Fetch likes dan news
#         likes = fetch_likes_from_express()
#         all_news = fetch_news_from_express()
        
#         if not all_news:
#             app.logger.warning("No news available from Express backend")
#             return jsonify({
#                 "error": "Tidak ada berita tersedia", 
#                 "data": []
#             }), 404
        
#         all_ids = [int(n.get('id')) for n in all_news]
        
#         # Dapatkan rekomendasi IDs
#         rec_ids = recommend_by_collab(likes, user_id, all_ids, limit)
        
#         if not rec_ids:
#             app.logger.info("No recommendations found")
#             return jsonify({
#                 "message": "Tidak ada rekomendasi ditemukan", 
#                 "data": []
#             }), 200
        
#         # Fetch detail berita yang direkomendasikan
#         token = get_auth_token()
#         headers = {}
#         if token:
#             headers['Authorization'] = token
        
#         results = []
#         for nid in rec_ids:
#             try:
#                 r = requests.get(
#                     f"{EXPRESS_BASE_URL}/news/{nid}", 
#                     headers=headers, 
#                     timeout=5
#                 )
#                 if r.ok:
#                     results.append(r.json())
#             except Exception as e:
#                 app.logger.error(f"Gagal fetch news {nid}: {e}")
#                 continue
        
#         app.logger.info(f"Returning {len(results)} collaborative recommendations")
#         return jsonify(results)
    
#     except Exception as e:
#         app.logger.error(f"Error di rec_collab: {e}", exc_info=True)
#         return jsonify({"error": str(e), "data": []}), 500

# # Optionally: accept POST with payload to compute recommendations locally
# @app.route("/recommend/content-post", methods=["POST"])
# def rec_content_post():
#     """
#     Accept JSON body:
#     {
#       "all_news": [ {id, title, content, category}, ... ],
#       "news_id": 12,
#       "limit": 5
#     }
#     """
#     try:
#         payload = request.get_json() or {}
#         all_news = payload.get("all_news", [])
#         news_id = int(payload.get("news_id", 0))
#         limit = int(payload.get("limit", 5))
#         rec_ids = recommend_by_content(all_news, news_id, limit)
#         return jsonify({"recommended_ids": rec_ids})
#     except Exception as e:
#         app.logger.error(f"Error di rec_content_post: {e}")
#         return jsonify({"error": str(e)}), 500

# @app.route("/recommend/collab-post", methods=["POST"])
# def rec_collab_post():
#     """
#     Accept JSON body:
#     {
#       "likes": [ { userId, newsId }, ... ],
#       "user_id": 5,
#       "all_news_ids": [1,2,3, ... ],
#       "limit": 5
#     }
#     """
#     try:
#         payload = request.get_json() or {}
#         likes = payload.get("likes", [])
#         user_id = int(payload.get("user_id", 0))
#         all_news_ids = payload.get("all_news_ids", [])
#         limit = int(payload.get("limit", 5))
#         rec_ids = recommend_by_collab(likes, user_id, all_news_ids, limit)
#         return jsonify({"recommended_ids": rec_ids})
#     except Exception as e:
#         app.logger.error(f"Error di rec_collab_post: {e}")
#         return jsonify({"error": str(e)}), 500

# if __name__ == "__main__":
#     app.run(host="0.0.0.0", port=PORT, debug=True)

import os
import math
import json
from typing import List
from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

# Konfigurasi
EXPRESS_BASE_URL = os.environ.get("EXPRESS_BASE_URL", "http://localhost:5004")
PORT = int(os.environ.get("PORT", 6000))

app = Flask(__name__)
CORS(app, supports_credentials=True, origins=["*", "http://localhost:5004", "http://localhost:3000"])

# ---------- Utility ----------

def get_auth_token():
    """Ambil token dari request header yang diteruskan dari client"""
    auth_header = request.headers.get('Authorization')
    return auth_header if auth_header else None

def fetch_news_from_express():
    """
    Mengambil semua berita dari backend Express.
    """
    try:
        headers = {}
        token = get_auth_token()
        if token:
            headers['Authorization'] = token
        
        url = f"{EXPRESS_BASE_URL}/news"
        app.logger.info(f"Fetching news from: {url}")
        
        resp = requests.get(url, headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        
        # Handle jika response adalah object dengan property 'data'
        if isinstance(data, dict) and 'data' in data:
            result = data['data']
        else:
            result = data
            
        app.logger.info(f"Successfully fetched {len(result) if isinstance(result, list) else 0} news items")
        return result
    except requests.exceptions.ConnectionError as e:
        app.logger.error(f"Connection error to Express backend: {e}")
        return []
    except requests.exceptions.Timeout as e:
        app.logger.error(f"Timeout connecting to Express backend: {e}")
        return []
    except Exception as e:
        app.logger.error(f"Gagal ambil news dari express: {e}")
        return []

def fetch_likes_from_express():
    """
    Mengambil history likes dari Express.
    """
    try:
        headers = {}
        token = get_auth_token()
        if token:
            headers['Authorization'] = token
        
        url = f"{EXPRESS_BASE_URL}/likes"
        app.logger.info(f"Fetching likes from: {url}")
            
        resp = requests.get(url, headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        
        # Handle jika response adalah object dengan property 'data'
        if isinstance(data, dict) and 'data' in data:
            result = data['data']
        else:
            result = data
            
        app.logger.info(f"Successfully fetched {len(result) if isinstance(result, list) else 0} likes")
        return result
    except requests.exceptions.ConnectionError as e:
        app.logger.error(f"Connection error to Express backend: {e}")
        return []
    except requests.exceptions.Timeout as e:
        app.logger.error(f"Timeout connecting to Express backend: {e}")
        return []
    except Exception as e:
        app.logger.error(f"Gagal ambil likes dari express: {e}")
        return []

# ---------- Content-based Recommendation ----------
def recommend_by_content(all_news: List[dict], target_id: int, limit: int = 5):
    """
    all_news: list of dicts with keys id, title, content (strings)
    returns: list of recommended news ids in descending score
    """
    if not all_news:
        app.logger.warning("No news data available for content-based filtering")
        return []

    try:
        df = pd.DataFrame(all_news)
        
        # Pastikan kolom yang diperlukan ada
        if 'id' not in df.columns:
            app.logger.error("News data missing 'id' column")
            return []
        
        # combine title + content as the document
        df['doc'] = df.apply(
            lambda r: (str(r.get('title', '')) + ' ' +
                      str(r.get('description', ''))).strip(), 
            axis=1
        )
        
        # if target not in df return empty
        if target_id not in df['id'].values:
            app.logger.warning(f"News ID {target_id} tidak ditemukan dalam dataset")
            return []

        # Vectorize
        tfidf = TfidfVectorizer(stop_words='english', max_features=5000)
        tfidf_matrix = tfidf.fit_transform(df['doc'].fillna(''))
        
        # cosine via linear_kernel (faster)
        cosine_sim = linear_kernel(tfidf_matrix, tfidf_matrix)

        # index mapping
        indices = pd.Series(df.index, index=df['id'])

        idx = indices[target_id]
        sim_scores = list(enumerate(cosine_sim[idx]))
        
        # exclude itself
        sim_scores = [(i, score) for i, score in sim_scores if i != idx]
        sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)
        
        rec_indices = [i for i, s in sim_scores[:limit]]
        rec_ids = df.iloc[rec_indices]['id'].tolist()
        
        app.logger.info(f"Content-based recommendations for news {target_id}: {rec_ids}")
        return rec_ids
    except Exception as e:
        app.logger.error(f"Error in recommend_by_content: {e}")
        return []

# ---------- Collaborative (item-based using likes) ----------
def recommend_by_collab(likes: List[dict], user_id: int, all_news_ids: List[int], limit: int = 5):
    """
    likes: list of { userId, newsId } atau { user_id, news_id }
    user_id: int
    all_news_ids: list of available news ids
    return list of recommended news ids
    """
    if not likes:
        app.logger.warning("No likes data available, using popularity-based fallback")
        return all_news_ids[:limit]

    try:
        df_likes = pd.DataFrame(likes)
        
        app.logger.info(f"Received likes data with columns: {df_likes.columns.tolist()}")
        app.logger.info(f"Total likes records: {len(df_likes)}")
        
        # PERBAIKAN: Handle berbagai format kolom (camelCase vs snake_case)
        column_mapping = {}
        for col in df_likes.columns:
            if col.lower() in ['user_id', 'userid']:
                column_mapping[col] = 'userId'
            elif col.lower() in ['news_id', 'newsid']:
                column_mapping[col] = 'newsId'
        
        if column_mapping:
            df_likes = df_likes.rename(columns=column_mapping)
            app.logger.info(f"Normalized columns to: {df_likes.columns.tolist()}")
        
        # Pastikan kolom yang diperlukan ada
        if 'userId' not in df_likes.columns or 'newsId' not in df_likes.columns:
            app.logger.error(f"Likes data missing required columns. Available: {df_likes.columns.tolist()}")
            return all_news_ids[:limit]
        
        # ensure types
        df_likes['userId'] = pd.to_numeric(df_likes['userId'], errors='coerce').astype('Int64')
        df_likes['newsId'] = pd.to_numeric(df_likes['newsId'], errors='coerce').astype('Int64')
        
        # Remove NaN values
        df_likes = df_likes.dropna(subset=['userId', 'newsId'])
        
        if len(df_likes) == 0:
            app.logger.warning("No valid likes data after cleaning")
            return all_news_ids[:limit]
        
        int_user = int(user_id)
        
        app.logger.info(f"Processing collaborative filtering for user {int_user}")
        app.logger.info(f"Total valid likes: {len(df_likes)}")
        app.logger.info(f"Unique users: {df_likes['userId'].nunique()}")
        app.logger.info(f"Unique news: {df_likes['newsId'].nunique()}")
        
        # PERBAIKAN: Cek apakah user sudah pernah like berita
        user_liked_news = df_likes[df_likes['userId'] == int_user]['newsId'].tolist()
        app.logger.info(f"User {int_user} has liked {len(user_liked_news)} news: {user_liked_news}")
        
        # STRATEGI BARU: 
        # 1. Jika user belum punya likes -> popularity-based
        # 2. Jika user punya likes sedikit (< 3) -> kombinasi popularity + item-based
        # 3. Jika user punya banyak likes (>= 3) -> pure item-based collaborative
        
        if len(user_liked_news) == 0:
            # User belum like apapun -> return berita paling populer
            app.logger.info("User has no likes, using pure popularity-based")
            popularity = df_likes['newsId'].value_counts()
            app.logger.info(f"Top 10 popular news: {popularity.head(10).to_dict()}")
            
            popular_ids = popularity.index.tolist()
            result = [int(x) for x in popular_ids[:limit] if x in all_news_ids]
            app.logger.info(f"Popularity-based recommendations: {result}")
            return result
        
        elif len(user_liked_news) < 3:
            # User punya sedikit likes -> hybrid approach
            app.logger.info("User has few likes, using hybrid approach")
            
            # A. Ambil berita yang disukai user lain yang juga suka berita yang sama
            similar_users = df_likes[df_likes['newsId'].isin(user_liked_news)]['userId'].unique()
            similar_users = [u for u in similar_users if u != int_user]
            
            app.logger.info(f"Found {len(similar_users)} similar users: {similar_users[:10]}")
            
            if len(similar_users) > 0:
                # Berita yang disukai similar users (exclude yang sudah di-like user)
                candidate_news = df_likes[
                    (df_likes['userId'].isin(similar_users)) & 
                    (~df_likes['newsId'].isin(user_liked_news))
                ]['newsId'].value_counts()
                
                app.logger.info(f"Candidates from similar users: {candidate_news.head(10).to_dict()}")
                
                candidate_ids = candidate_news.index.tolist()[:limit]
            else:
                candidate_ids = []
            
            # B. Jika tidak cukup, tambahkan dari popularity
            if len(candidate_ids) < limit:
                popularity = df_likes[~df_likes['newsId'].isin(user_liked_news)]['newsId'].value_counts()
                popular_ids = popularity.index.tolist()
                
                for nid in popular_ids:
                    if nid not in candidate_ids and len(candidate_ids) < limit:
                        candidate_ids.append(nid)
            
            result = [int(x) for x in candidate_ids[:limit] if x in all_news_ids]
            app.logger.info(f"Hybrid recommendations: {result}")
            return result
        
        else:
            # User punya banyak likes -> gunakan item-based collaborative filtering
            app.logger.info("User has sufficient likes, using item-based collaborative filtering")
            
            # pivot: rows newsId, cols userId -> binary
            try:
                pivot = pd.crosstab(df_likes['newsId'], df_likes['userId'])
                app.logger.info(f"Pivot table created: {pivot.shape}")
                app.logger.info(f"Pivot columns (users): {pivot.columns.tolist()[:20]}")
                app.logger.info(f"Pivot index (news): {pivot.index.tolist()[:20]}")
            except Exception as e:
                app.logger.error(f"Error creating pivot table: {e}")
                return all_news_ids[:limit]
            
            # ensure all news exist
            for nid in all_news_ids:
                if nid not in pivot.index:
                    pivot.loc[nid] = 0
            pivot = pivot.sort_index()

            # if user not in pivot -> fallback
            if int_user not in pivot.columns:
                app.logger.info(f"User {int_user} not in pivot table")
                pop = df_likes['newsId'].value_counts().index.tolist()
                result = [int(x) for x in pop[:limit] if x in all_news_ids]
                app.logger.info(f"Popularity-based recommendations (user not in pivot): {result}")
                return result

            # vectorize rows
            mat = pivot.values.astype(float)
            
            # normalize
            norms = np.linalg.norm(mat, axis=1)
            norms[norms == 0] = 1.0
            mat_norm = mat / norms[:, None]

            idx_map = {nid: i for i, nid in enumerate(pivot.index)}
            liked_idx = [idx_map[nid] for nid in user_liked_news if nid in idx_map]

            app.logger.info(f"Computing similarity for {len(liked_idx)} liked items")

            # STEP 1: Hitung similarity scores
            scores = {}
            all_indices = list(range(mat_norm.shape[0]))
            
            for j in all_indices:
                nid = pivot.index[j]
                if nid in user_liked_news:
                    continue
                # compute average cosine sim to liked items
                sims = []
                for li in liked_idx:
                    sim_score = np.dot(mat_norm[j], mat_norm[li])
                    sims.append(sim_score)
                avg = float(np.mean(sims)) if sims else 0.0
                scores[nid] = avg

            app.logger.info(f"Computed similarity for {len(scores)} candidate news")
            
            # ===== MULAI HYBRID SCORING =====
            popularity = df_likes['newsId'].value_counts()
            max_popularity = popularity.max() if len(popularity) > 0 else 1
            
            popularity_normalized = {
                int(nid): count / max_popularity 
                for nid, count in popularity.items()
            }
            
            app.logger.info(f"Popularity scores (top 10): {dict(list(popularity_normalized.items())[:10])}")
            
            SIMILARITY_WEIGHT = 0.7
            POPULARITY_WEIGHT = 0.3
            MINIMUM_SCORE = 0.1  # PERBAIKAN: Threshold minimum
            
            hybrid_scores = {}
            for nid in scores.keys():
                similarity_score = scores[nid]
                popularity_score = popularity_normalized.get(nid, 0)
                
                hybrid_score = (SIMILARITY_WEIGHT * similarity_score) + (POPULARITY_WEIGHT * popularity_score)
                
                # PERBAIKAN: Hanya tambahkan jika score > threshold
                if hybrid_score >= MINIMUM_SCORE:
                    hybrid_scores[nid] = hybrid_score
                
                if nid in list(scores.keys())[:10]:
                    app.logger.info(
                        f"  News {nid}: similarity={similarity_score:.4f}, "
                        f"popularity={popularity_score:.4f}, hybrid={hybrid_score:.4f}"
                    )
            
            app.logger.info(f"After filtering (score >= {MINIMUM_SCORE}): {len(hybrid_scores)} candidates")
            
            sorted_nids = sorted(hybrid_scores.items(), key=lambda x: x[1], reverse=True)
            
            app.logger.info(f"Top 10 hybrid scores:")
            for nid, scr in sorted_nids[:10]:
                app.logger.info(f"  News {nid}: {scr:.4f}")
            
            rec_ids = [int(nid) for nid, scr in sorted_nids[:limit]]
            
            # PERBAIKAN: Jika tidak cukup, tambahkan dari berita populer yang belum di-like
            if len(rec_ids) < limit:
                app.logger.info(f"Only {len(rec_ids)} recommendations, adding popular news")
                
                # Berita populer yang belum di-like dan belum di-recommend
                popular_candidates = [
                    int(nid) for nid in popularity.index 
                    if nid not in user_liked_news and nid not in rec_ids
                ]
                
                app.logger.info(f"Popular candidates to add: {popular_candidates[:5]}")
                
                # Tambahkan sampai mencukupi
                for pop_id in popular_candidates:
                    if len(rec_ids) >= limit:
                        break
                    rec_ids.append(pop_id)
                    app.logger.info(f"  Added popular news {pop_id} (likes: {popularity[pop_id]})")
            
            app.logger.info(f"Final hybrid collaborative recommendations: {rec_ids}")
            
            return rec_ids
            
    except Exception as e:
        app.logger.error(f"Error in recommend_by_collab: {e}", exc_info=True)
        # Fallback ke popularity
        try:
            df_likes = pd.DataFrame(likes)
            if 'newsId' in df_likes.columns or 'news_id' in df_likes.columns:
                news_col = 'newsId' if 'newsId' in df_likes.columns else 'news_id'
                popularity = df_likes[news_col].value_counts()
                result = [int(x) for x in popularity.index.tolist()[:limit] if x in all_news_ids]
                app.logger.info(f"Error fallback to popularity: {result}")
                return result
        except:
            pass
        return all_news_ids[:limit]

# ---------- Endpoints ----------

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok", 
        "service": "recommendation", 
        "express_base": EXPRESS_BASE_URL,
        "port": PORT
    })

@app.route("/recommend/content/<int:news_id>", methods=["GET"])
def rec_content(news_id):
    """
    Query params: limit (optional)
    Merekomendasikan berita berdasarkan kesamaan konten dengan berita news_id
    """
    try:
        limit = int(request.args.get("limit", 5))
        
        app.logger.info(f"Content-based recommendation request for news_id={news_id}, limit={limit}")
        
        # Fetch semua berita dari Express
        all_news = fetch_news_from_express()
        
        if not all_news:
            app.logger.warning("No news available from Express backend")
            return jsonify({
                "error": "Tidak ada berita tersedia", 
                "data": []
            }), 404
        
        # Dapatkan rekomendasi IDs
        rec_ids = recommend_by_content(all_news, news_id, limit)
        
        if not rec_ids:
            app.logger.info("No recommendations found")
            return jsonify({
                "message": "Tidak ada rekomendasi ditemukan", 
                "data": []
            }), 200
        
        # Fetch detail berita yang direkomendasikan
        token = get_auth_token()
        headers = {}
        if token:
            headers['Authorization'] = token
        
        results = []
        for nid in rec_ids:
            try:
                r = requests.get(
                    f"{EXPRESS_BASE_URL}/news/{nid}", 
                    headers=headers, 
                    timeout=5
                )
                if r.ok:
                    results.append(r.json())
            except Exception as e:
                app.logger.error(f"Gagal fetch news {nid}: {e}")
                continue
        
        app.logger.info(f"Returning {len(results)} content-based recommendations")
        return jsonify(results)
    
    except Exception as e:
        app.logger.error(f"Error di rec_content: {e}", exc_info=True)
        return jsonify({"error": str(e), "data": []}), 500

@app.route("/recommend/collab/<int:user_id>", methods=["GET"])
def rec_collab(user_id):
    """
    Query params: limit (optional)
    Merekomendasikan berita untuk user_id berdasarkan collaborative filtering
    """
    try:
        limit = int(request.args.get("limit", 5))
        
        app.logger.info(f"=== COLLABORATIVE FILTERING START ===")
        app.logger.info(f"Request for user_id={user_id}, limit={limit}")
        
        # Fetch likes dan news
        likes = fetch_likes_from_express()
        all_news = fetch_news_from_express()
        
        app.logger.info(f"Fetched {len(likes)} likes and {len(all_news)} news items")
        
        if not all_news:
            app.logger.warning("No news available from Express backend")
            return jsonify({
                "error": "Tidak ada berita tersedia", 
                "data": []
            }), 404
        
        all_ids = [int(n.get('id')) for n in all_news]
        app.logger.info(f"Available news IDs: {len(all_ids)} items")
        
        # Dapatkan rekomendasi IDs
        rec_ids = recommend_by_collab(likes, user_id, all_ids, limit)
        
        app.logger.info(f"Generated {len(rec_ids)} recommendation IDs: {rec_ids}")
        
        if not rec_ids:
            app.logger.info("No recommendations found")
            return jsonify({
                "message": "Tidak ada rekomendasi ditemukan", 
                "data": []
            }), 200
        
        # Fetch detail berita yang direkomendasikan
        token = get_auth_token()
        headers = {}
        if token:
            headers['Authorization'] = token
        
        results = []
        for nid in rec_ids:
            try:
                r = requests.get(
                    f"{EXPRESS_BASE_URL}/news/{nid}", 
                    headers=headers, 
                    timeout=5
                )
                if r.ok:
                    news_data = r.json()
                    results.append(news_data)
                    app.logger.info(f"Successfully fetched news {nid}")
                else:
                    app.logger.warning(f"Failed to fetch news {nid}: {r.status_code}")
            except Exception as e:
                app.logger.error(f"Gagal fetch news {nid}: {e}")
                continue
        
        app.logger.info(f"=== COLLABORATIVE FILTERING END ===")
        app.logger.info(f"Returning {len(results)} collaborative recommendations")
        
        return jsonify(results)
    
    except Exception as e:
        app.logger.error(f"=== COLLABORATIVE FILTERING ERROR ===")
        app.logger.error(f"Error di rec_collab: {e}", exc_info=True)
        return jsonify({"error": str(e), "data": []}), 500

# Optionally: accept POST with payload to compute recommendations locally
@app.route("/recommend/content-post", methods=["POST"])
def rec_content_post():
    """
    Accept JSON body:
    {
      "all_news": [ {id, title, content, category}, ... ],
      "news_id": 12,
      "limit": 5
    }
    """
    try:
        payload = request.get_json() or {}
        all_news = payload.get("all_news", [])
        news_id = int(payload.get("news_id", 0))
        limit = int(payload.get("limit", 5))
        rec_ids = recommend_by_content(all_news, news_id, limit)
        return jsonify({"recommended_ids": rec_ids})
    except Exception as e:
        app.logger.error(f"Error di rec_content_post: {e}")
        return jsonify({"error": str(e)}), 500

@app.route("/recommend/collab-post", methods=["POST"])
def rec_collab_post():
    """
    Accept JSON body:
    {
      "likes": [ { userId, newsId }, ... ],
      "user_id": 5,
      "all_news_ids": [1,2,3, ... ],
      "limit": 5
    }
    """
    try:
        payload = request.get_json() or {}
        likes = payload.get("likes", [])
        user_id = int(payload.get("user_id", 0))
        all_news_ids = payload.get("all_news_ids", [])
        limit = int(payload.get("limit", 5))
        rec_ids = recommend_by_collab(likes, user_id, all_news_ids, limit)
        return jsonify({"recommended_ids": rec_ids})
    except Exception as e:
        app.logger.error(f"Error di rec_collab_post: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT, debug=True)
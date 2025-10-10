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
CORS(app, supports_credentials=True)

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
        
        resp = requests.get(f"{EXPRESS_BASE_URL}/news", headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        
        # Handle jika response adalah object dengan property 'data'
        if isinstance(data, dict) and 'data' in data:
            return data['data']
        return data
    except Exception as e:
        app.logger.error("Gagal ambil news dari express: %s", e)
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
            
        resp = requests.get(f"{EXPRESS_BASE_URL}/likes", headers=headers, timeout=10)
        resp.raise_for_status()
        data = resp.json()
        
        # Handle jika response adalah object dengan property 'data'
        if isinstance(data, dict) and 'data' in data:
            return data['data']
        return data
    except Exception as e:
        app.logger.error("Gagal ambil likes dari express: %s", e)
        return []

# ---------- Content-based Recommendation ----------
def recommend_by_content(all_news: List[dict], target_id: int, limit: int = 5):
    """
    all_news: list of dicts with keys id, title, content (strings)
    returns: list of recommended news ids in descending score
    """
    if not all_news:
        return []

    df = pd.DataFrame(all_news)
    
    # PERBAIKAN: Pastikan ada kolom yang diperlukan
    required_cols = ['id', 'title']
    for col in required_cols:
        if col not in df.columns:
            app.logger.error(f"Column '{col}' tidak ada dalam data berita")
            return []
    
    # combine title + content + description as the document
    df['doc'] = df.apply(lambda r: ' '.join([
        str(r.get('title', '')),
        str(r.get('content', '')),
        str(r.get('description', ''))
    ]).strip(), axis=1)
    
    # if target not in df return empty
    if target_id not in df['id'].values:
        app.logger.warning(f"News ID {target_id} tidak ditemukan dalam dataset")
        return []

    # PERBAIKAN: Filter dokumen kosong
    df = df[df['doc'].str.len() > 0].reset_index(drop=True)
    
    if len(df) < 2:
        app.logger.warning("Tidak cukup dokumen untuk rekomendasi")
        return []

    # Vectorize
    tfidf = TfidfVectorizer(stop_words='english', max_features=5000, min_df=1)
    tfidf_matrix = tfidf.fit_transform(df['doc'].fillna(''))
    
    # cosine via linear_kernel (faster)
    cosine_sim = linear_kernel(tfidf_matrix, tfidf_matrix)

    # index mapping
    indices = pd.Series(df.index, index=df['id']).to_dict()
    
    if target_id not in indices:
        app.logger.warning(f"News ID {target_id} tidak ada setelah filtering")
        return []

    idx = indices[target_id]
    sim_scores = list(enumerate(cosine_sim[idx]))
    
    # exclude itself and sort by similarity
    sim_scores = [(i, score) for i, score in sim_scores if i != idx and score > 0]
    sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)
    
    # PERBAIKAN: Log similarity scores untuk debugging
    app.logger.info(f"Content-based for news {target_id}: Found {len(sim_scores)} similar items")
    for i, (idx_sim, score) in enumerate(sim_scores[:limit]):
        app.logger.info(f"  Rank {i+1}: News ID {df.iloc[idx_sim]['id']} with score {score:.4f}")
    
    rec_indices = [i for i, s in sim_scores[:limit]]
    rec_ids = df.iloc[rec_indices]['id'].tolist()
    return rec_ids

# ---------- Collaborative (item-based using likes) ----------
def recommend_by_collab(likes: List[dict], user_id: int, all_news_ids: List[int], limit: int = 5):
    """
    likes: list of { userId, newsId }
    user_id: int
    all_news_ids: list of available news ids
    return list of recommended news ids
    """
    if not likes:
        # fallback: return empty untuk menghindari rekomendasi random
        app.logger.warning("Tidak ada data likes untuk collaborative filtering")
        return []

    df_likes = pd.DataFrame(likes)
    
    # PERBAIKAN: Validasi kolom yang diperlukan
    if 'userId' not in df_likes.columns or 'newsId' not in df_likes.columns:
        app.logger.error("Kolom 'userId' atau 'newsId' tidak ada dalam data likes")
        return []
    
    # ensure types
    df_likes['userId'] = df_likes['userId'].astype(int)
    df_likes['newsId'] = df_likes['newsId'].astype(int)
    int_user = int(user_id)

    # PERBAIKAN: Log untuk debugging
    app.logger.info(f"Collaborative filtering for user {int_user}")
    app.logger.info(f"Total likes in system: {len(df_likes)}")
    app.logger.info(f"Unique users: {df_likes['userId'].nunique()}")
    app.logger.info(f"Unique news: {df_likes['newsId'].nunique()}")

    # pivot: rows newsId, cols userId -> binary
    pivot = pd.crosstab(df_likes['newsId'], df_likes['userId'])
    
    # ensure all news exist
    for nid in all_news_ids:
        if nid not in pivot.index:
            pivot.loc[nid] = 0
    pivot = pivot.sort_index()

    # if user has no likes -> return empty (bukan popularity-based)
    if int_user not in pivot.columns:
        app.logger.info(f"User {int_user} tidak ada dalam data likes")
        return []
    
    user_likes_count = pivot[int_user].sum()
    if user_likes_count == 0:
        app.logger.info(f"User {int_user} belum memiliki likes")
        return []

    user_liked = pivot[pivot[int_user] == 1].index.tolist()
    app.logger.info(f"User {int_user} has liked {len(user_liked)} news: {user_liked}")

    # item-based: compute similarity of candidate item to user's liked items
    mat = pivot.values.astype(float)
    
    # normalize
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    mat_norm = mat / norms

    idx_map = {nid: i for i, nid in enumerate(pivot.index)}
    liked_idx = [idx_map[nid] for nid in user_liked]

    scores = {}
    all_indices = list(range(mat_norm.shape[0]))
    
    for j in all_indices:
        nid = pivot.index[j]
        
        # skip already liked items
        if nid in user_liked:
            continue
        
        # compute average cosine sim to liked items
        sims = []
        for li in liked_idx:
            sim = np.dot(mat_norm[j], mat_norm[li])
            if sim > 0:  # PERBAIKAN: hanya hitung similarity positif
                sims.append(sim)
        
        if sims:
            avg = float(np.mean(sims))
            scores[nid] = avg

    # PERBAIKAN: Log top scores
    app.logger.info(f"Calculated scores for {len(scores)} candidate news")
    
    # sort by score
    sorted_nids = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    
    # Log top recommendations
    for i, (nid, score) in enumerate(sorted_nids[:limit]):
        app.logger.info(f"  Rank {i+1}: News ID {nid} with score {score:.4f}")
    
    rec_ids = [int(nid) for nid, scr in sorted_nids[:limit]]
    return rec_ids

# ---------- Endpoints ----------

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok", 
        "service": "recommendation", 
        "express_base": EXPRESS_BASE_URL
    })

@app.route("/recommend/content/<int:news_id>", methods=["GET"])
def rec_content(news_id):
    """
    Query params: limit (optional)
    Merekomendasikan berita berdasarkan kesamaan konten dengan berita news_id
    """
    try:
        limit = int(request.args.get("limit", 5))
        
        app.logger.info(f"=== CONTENT-BASED REQUEST ===")
        app.logger.info(f"News ID: {news_id}, Limit: {limit}")
        
        # Fetch semua berita dari Express
        all_news = fetch_news_from_express()
        
        if not all_news:
            app.logger.error("Tidak ada berita tersedia dari Express")
            return jsonify([]), 200
        
        app.logger.info(f"Fetched {len(all_news)} news from Express")
        
        # Dapatkan rekomendasi IDs
        rec_ids = recommend_by_content(all_news, news_id, limit)
        
        if not rec_ids:
            app.logger.warning("Tidak ada rekomendasi ditemukan")
            return jsonify([]), 200
        
        app.logger.info(f"Recommended IDs: {rec_ids}")
        
        # Fetch detail berita yang direkomendasikan
        token = get_auth_token()
        headers = {}
        if token:
            headers['Authorization'] = token
        
        results = []
        for nid in rec_ids:
            try:
                r = requests.get(f"{EXPRESS_BASE_URL}/news/{nid}", headers=headers, timeout=5)
                if r.ok:
                    results.append(r.json())
                else:
                    app.logger.warning(f"Failed to fetch news {nid}: {r.status_code}")
            except Exception as e:
                app.logger.error(f"Error fetching news {nid}: {e}")
                continue
        
        app.logger.info(f"Returning {len(results)} recommendations")
        return jsonify(results)
    
    except Exception as e:
        app.logger.error(f"Error di rec_content: {e}", exc_info=True)
        return jsonify([]), 500

@app.route("/recommend/collab/<int:user_id>", methods=["GET"])
def rec_collab(user_id):
    """
    Query params: limit (optional)
    Merekomendasikan berita untuk user_id berdasarkan collaborative filtering
    """
    try:
        limit = int(request.args.get("limit", 5))
        
        app.logger.info(f"=== COLLABORATIVE FILTERING REQUEST ===")
        app.logger.info(f"User ID: {user_id}, Limit: {limit}")
        
        # Fetch likes dan news
        likes = fetch_likes_from_express()
        all_news = fetch_news_from_express()
        
        if not all_news:
            app.logger.error("Tidak ada berita tersedia dari Express")
            return jsonify([]), 200
        
        app.logger.info(f"Fetched {len(all_news)} news and {len(likes)} likes from Express")
        
        all_ids = [int(n.get('id')) for n in all_news if 'id' in n]
        
        # Dapatkan rekomendasi IDs
        rec_ids = recommend_by_collab(likes, user_id, all_ids, limit)
        
        if not rec_ids:
            app.logger.warning("Tidak ada rekomendasi ditemukan")
            return jsonify([]), 200
        
        app.logger.info(f"Recommended IDs: {rec_ids}")
        
        # Fetch detail berita yang direkomendasikan
        token = get_auth_token()
        headers = {}
        if token:
            headers['Authorization'] = token
        
        results = []
        for nid in rec_ids:
            try:
                r = requests.get(f"{EXPRESS_BASE_URL}/news/{nid}", headers=headers, timeout=5)
                if r.ok:
                    results.append(r.json())
                else:
                    app.logger.warning(f"Failed to fetch news {nid}: {r.status_code}")
            except Exception as e:
                app.logger.error(f"Error fetching news {nid}: {e}")
                continue
        
        app.logger.info(f"Returning {len(results)} recommendations")
        return jsonify(results)
    
    except Exception as e:
        app.logger.error(f"Error di rec_collab: {e}", exc_info=True)
        return jsonify([]), 500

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
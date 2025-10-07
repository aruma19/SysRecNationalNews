# app.py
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
TOKEN = "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwidXNlcm5hbWUiOiJmYXJza3V5IiwiZW1haWwiOiJmYXJza3V5QGdtYWlsLmNvbSIsImdlbmRlciI6Ik1hbGUiLCJjcmVhdGVkQXQiOiIyMDI1LTA1LTIxVDE0OjU2OjE3LjAwMFoiLCJ1cGRhdGVkQXQiOiIyMDI1LTEwLTA3VDExOjMxOjU2LjAwMFoiLCJyb2xlIjoidXNlciIsImlhdCI6MTc1OTgzNzcwOCwiZXhwIjoxNzU5ODQxMzA4fQ.Ti613OCwvFHLc4kR-nCHTkAKOSa09Xob1Pe9ID8AX4k"

app = Flask(__name__)
CORS(app, supports_credentials=True)

# ---------- Utility ----------

def get_news():
    try:
        headers = {"Authorization": TOKEN}
        response = requests.get(f"{EXPRESS_BASE_URL}/news", headers=headers)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Gagal ambil news dari express: {e}")
        return []
    
def fetch_news_from_express():
    """
    Mengambil semua berita dari backend Express.
    Expect Express menyediakan endpoint GET /news yang mengembalikan list berita
    dengan fields minimal: id, title, content, category (content boleh kosong).
    """
    try:
        resp = requests.get(f"{EXPRESS_BASE_URL}/news", timeout=10)
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        app.logger.error("Gagal ambil news dari express: %s", e)
        return []

def fetch_likes_from_express():
    """
    Mengambil history likes dari Express.
    Expect Express menyediakan endpoint GET /likes yang mengembalikan list
    object: { userId, newsId }.
    """
    try:
        resp = requests.get(f"{EXPRESS_BASE_URL}/likes", timeout=10)
        resp.raise_for_status()
        return resp.json()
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
    # combine title + content as the document
    df['doc'] = df.apply(lambda r: (str(r.get('title','')) + ' ' + str(r.get('content',''))).strip(), axis=1)
    # if target not in df return empty
    if target_id not in df['id'].values:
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
        # fallback: return top news ids (first ones)
        return all_news_ids[:limit]

    df_likes = pd.DataFrame(likes)
    # ensure types
    df_likes['userId'] = df_likes['userId'].astype(str)
    df_likes['newsId'] = df_likes['newsId'].astype(str)
    str_user = str(user_id)

    # pivot: rows newsId, cols userId -> binary
    pivot = pd.crosstab(df_likes['newsId'], df_likes['userId'])
    # ensure all news exist
    for nid in map(str, all_news_ids):
        if nid not in pivot.index:
            pivot.loc[nid] = 0
    pivot = pivot.sort_index()

    # if user has no likes -> fallback to popularity
    if str_user not in pivot.columns or pivot[str_user].sum() == 0:
        pop = df_likes['newsId'].value_counts().index.tolist()
        # ensure ints
        return [int(x) for x in pop[:limit]]

    user_liked = pivot[pivot[str_user] == 1].index.tolist()

    # item-based: compute similarity of candidate item to user's liked items
    # vectorize rows
    mat = pivot.values.astype(float)
    # normalize
    norms = np.linalg.norm(mat, axis=1)
    # avoid zero-division
    norms[norms == 0] = 1.0
    mat_norm = mat / norms[:, None]

    idx_map = {nid: i for i, nid in enumerate(pivot.index)}
    liked_idx = [idx_map[nid] for nid in user_liked]

    scores = {}
    all_indices = list(range(mat_norm.shape[0]))
    for j in all_indices:
        nid = pivot.index[j]
        if str(j) == '':  # no
            pass
        if pivot.index[j] in user_liked:
            continue
        # compute average cosine sim to liked items
        sims = []
        for li in liked_idx:
            sims.append(np.dot(mat_norm[j], mat_norm[li]))
        avg = float(np.mean(sims)) if sims else 0.0
        scores[nid] = avg

    # sort by score
    sorted_nids = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    rec_ids = [int(nid) for nid, scr in sorted_nids[:limit]]
    return rec_ids

# ---------- Endpoints ----------

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "recommendation", "express_base": EXPRESS_BASE_URL})

@app.route("/recommend/content/<int:news_id>", methods=["GET"])
def rec_content(news_id):
    """
    Query params: limit (optional)
    """
    limit = int(request.args.get("limit", 5))
    # Jika client mengirim data via POST (body) kita support juga,
    # tapi karena method GET dipakai, kita fetch dari express.
    all_news = fetch_news_from_express()
    # expect list of objects. If express returns object with data property, try to extract
    if isinstance(all_news, dict) and 'data' in all_news:
        all_news = all_news['data']
    rec_ids = recommend_by_content(all_news, news_id, limit)
    # obat: ambil full objects of rec_ids from express if possible
    if rec_ids:
        try:
            # call express for each id or use batch endpoint /news?ids=1,2,3
            # first try batch
            ids_param = ",".join(map(str, rec_ids))
            r = requests.get(f"{EXPRESS_BASE_URL}/news?ids={ids_param}", timeout=10)
            if r.ok:
                return jsonify(r.json())
        except Exception:
            app.logger.debug("Batch fetch failed, fallback single fetch.")
        # fallback single
        results = []
        for nid in rec_ids:
            try:
                r = requests.get(f"{EXPRESS_BASE_URL}/news/{nid}", timeout=5)
                if r.ok:
                    results.append(r.json())
            except Exception:
                continue
        return jsonify(results)
    return jsonify([])

@app.route("/recommend/collab/<user_id>", methods=["GET"])
def rec_collab(user_id):
    limit = int(request.args.get("limit", 5))
    likes = fetch_likes_from_express()
    # if express returns object
    if isinstance(likes, dict) and 'data' in likes:
        likes = likes['data']
    all_news = fetch_news_from_express()
    if isinstance(all_news, dict) and 'data' in all_news:
        all_news = all_news['data']
    all_ids = [int(n.get('id')) for n in all_news] if all_news else []
    rec_ids = recommend_by_collab(likes, user_id, all_ids, limit)
    # fetch objects
    results = []
    for nid in rec_ids:
        try:
            r = requests.get(f"{EXPRESS_BASE_URL}/news/{nid}", timeout=5)
            if r.ok:
                results.append(r.json())
        except Exception:
            continue
    return jsonify(results)

# Optionally: accept POST with payload to compute recommendations locally (no dependency on express)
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
    payload = request.get_json() or {}
    all_news = payload.get("all_news", [])
    news_id = int(payload.get("news_id", 0))
    limit = int(payload.get("limit", 5))
    rec_ids = recommend_by_content(all_news, news_id, limit)
    # return ids
    return jsonify({"recommended_ids": rec_ids})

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
    payload = request.get_json() or {}
    likes = payload.get("likes", [])
    user_id = payload.get("user_id", "")
    all_news_ids = payload.get("all_news_ids", [])
    limit = int(payload.get("limit", 5))
    rec_ids = recommend_by_collab(likes, user_id, all_news_ids, limit)
    return jsonify({"recommended_ids": rec_ids})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=PORT, debug=True)

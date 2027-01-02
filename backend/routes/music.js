
import express from 'express'
import { protect } from '../middleware/auth.js'

const router = express.Router()

const searchCache = new Map()
const CACHE_TTL = 5 * 60 * 1000

router.get('/search', protect, async (req, res) => {
  try {
    const query = String(req.query.q || '').trim()

    if (!query) {
      return res.status(400).json({ message: 'Search query is required' })
    }

    if (query.length > 100) {
      return res.status(400).json({ message: 'Search query is too long' })
    }

    const apiKey = process.env.YOUTUBE_API_KEY

    if (!apiKey) {
      return res.status(500).json({
        message: 'YouTube API key is not configured'
      })
    }

    const cacheKey = query.toLowerCase()
    const cached = searchCache.get(cacheKey)

    if (cached && Date.now() - cached.time < CACHE_TTL) {
      return res.json({ items: cached.items })
    }

    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      videoCategoryId: '10',
      maxResults: '10',
      q: query,
      key: apiKey
    })

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params}`
    )

    const data = await response.json()

    if (!response.ok) {
      console.error('YouTube API error:', data.error?.message)

      return res.status(response.status === 403 ? 503 : 502).json({
        message: 'YouTube search is temporarily unavailable'
      })
    }

    const items = (data.items || [])
      .filter(item => item.id?.videoId)
      .map(item => ({
        videoId: item.id.videoId,
        title: item.snippet.title,
        channelTitle: item.snippet.channelTitle,
        thumbnail:
          item.snippet.thumbnails?.medium?.url ||
          item.snippet.thumbnails?.default?.url ||
          ''
      }))

    searchCache.set(cacheKey, {
      items,
      time: Date.now()
    })

    if (searchCache.size > 100) {
      const oldestKey = searchCache.keys().next().value
      searchCache.delete(oldestKey)
    }

    res.json({ items })
  } catch (error) {
    console.error('Music search error:', error.message)

    res.status(500).json({
      message: 'Unable to search YouTube'
    })
  }
})

export default router

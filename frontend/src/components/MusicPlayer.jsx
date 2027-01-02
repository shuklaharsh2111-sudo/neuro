
import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {
    SkipBack,
    SkipForward,
    Play,
    Pause,
    Search,
    X,
    Music2,
    LoaderCircle
} from 'lucide-react'
import '../styles/musciplayer.css'

let youtubeApiPromise = null

function loadYouTubeAPI() {
    if (window.YT?.Player) return Promise.resolve(window.YT)

    if (youtubeApiPromise) return youtubeApiPromise

    youtubeApiPromise = new Promise((resolve, reject) => {
        const previousCallback = window.onYouTubeIframeAPIReady

        window.onYouTubeIframeAPIReady = () => {
            previousCallback?.()
            resolve(window.YT)
        }

        let script = document.getElementById('youtube-iframe-api')

        if (!script) {
            script = document.createElement('script')
            script.id = 'youtube-iframe-api'
            script.src = 'https://www.youtube.com/iframe_api'
            script.async = true
            script.onerror = () => {
                youtubeApiPromise = null
                reject(new Error('YouTube player failed to load'))
            }
            document.head.appendChild(script)
        }
    })

    return youtubeApiPromise
}

export default function MusicPlayer() {
    const [panelOpen, setPanelOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [playlist, setPlaylist] = useState([])
    const [currentIndex, setCurrentIndex] = useState(-1)
    const [currentSong, setCurrentSong] = useState(null)
    const [isPlaying, setIsPlaying] = useState(false)
    const [searching, setSearching] = useState(false)
    const [playerReady, setPlayerReady] = useState(false)
    const [error, setError] = useState('')

    const playerRef = useRef(null)
    const playerMountRef = useRef(null)
    const inputRef = useRef(null)

    const playlistRef = useRef([])
    const currentIndexRef = useRef(-1)
    const searchRequestRef = useRef(0)

    // Search YouTube
    const searchSongs = useCallback(async (e, searchValue = query) => {
        e?.preventDefault()

        const term = searchValue.trim()

        if (term.length < 3) return

        const requestId = ++searchRequestRef.current

        setSearching(true)
        setError('')

        try {
            const { data } = await axios.get('/api/music/search', {
                params: { q: term },
                withCredentials: true
            })

            if (requestId !== searchRequestRef.current) return

            setResults(data.items || [])

            if (!data.items?.length) {
                setError('No songs found. Try another search.')
            }
        } catch (err) {
            if (requestId !== searchRequestRef.current) return

            setError(
                err.response?.data?.message || 'Unable to search YouTube.'
            )
            setResults([])
        } finally {
            if (requestId === searchRequestRef.current) {
                setSearching(false)
            }
        }
    }, [query])

    // Live search after 3 characters
    useEffect(() => {
        const searchTerm = query.trim()

        if (searchTerm.length < 3) {
            searchRequestRef.current++
            setResults([])
            setError('')
            setSearching(false)
            return
        }

        const timer = setTimeout(() => {
            searchSongs(null, searchTerm)
        }, 500)

        return () => clearTimeout(timer)
    }, [query, searchSongs])

    // Initialize YouTube player once; keep it alive outside the modal
    useEffect(() => {
        let cancelled = false

        loadYouTubeAPI()
            .then(YT => {
                if (cancelled || !playerMountRef.current) return

                playerRef.current = new YT.Player(playerMountRef.current, {
                    width: '200',
                    height: '200',
                    playerVars: {
                        playsinline: 1,
                        rel: 0,
                        controls: 0,
                        modestbranding: 1
                    },
                    events: {
                        onReady: () => {
                            if (!cancelled) setPlayerReady(true)
                        },

                        onStateChange: event => {
                            if (cancelled) return

                            setIsPlaying(
                                event.data === YT.PlayerState.PLAYING
                            )

                            if (event.data === YT.PlayerState.ENDED) {
                                const nextIndex = currentIndexRef.current + 1
                                const list = playlistRef.current

                                if (nextIndex < list.length) {
                                    currentIndexRef.current = nextIndex
                                    setCurrentIndex(nextIndex)
                                    setCurrentSong(list[nextIndex])
                                } else {
                                    setIsPlaying(false)
                                }
                            }
                        },

                        onError: () => {
                            if (!cancelled) {
                                setIsPlaying(false)
                                setError('Unable to play this song. Try another song.')
                            }
                        }
                    }
                })
            })
            .catch(err => {
                if (!cancelled) setError(err.message)
            })

        return () => {
            cancelled = true

            if (playerRef.current) {
                playerRef.current.destroy()
                playerRef.current = null
            }
        }
    }, [])

    // Play selected song without depending on modal visibility
    useEffect(() => {
        if (!playerReady || !currentSong) return

        setError('')
        playerRef.current?.loadVideoById(currentSong.videoId)
    }, [currentSong, playerReady])

    // Focus search input when modal opens
    useEffect(() => {
        if (!panelOpen) return

        const timer = setTimeout(() => {
            inputRef.current?.focus()
        }, 100)

        return () => clearTimeout(timer)
    }, [panelOpen])

    // Select and immediately play a song
    const selectSong = (song, index, list = results) => {
        playlistRef.current = list
        currentIndexRef.current = index

        setPlaylist(list)
        setCurrentIndex(index)
        setCurrentSong(song)
        setIsPlaying(true)
        setError('')
        setPanelOpen(false)
    }

    // Previous / Next
    const changeSong = useCallback((direction) => {
        const list = playlistRef.current

        if (!list.length) return

        const current = currentIndexRef.current
        const next = (current + direction + list.length) % list.length

        currentIndexRef.current = next

        setCurrentIndex(next)
        setCurrentSong(list[next])
        setIsPlaying(true)
    }, [])

    // Play / Pause
    const togglePlayback = () => {
        if (!currentSong) {
            setPanelOpen(true)
            return
        }

        if (!playerReady) return

        if (isPlaying) {
            playerRef.current?.pauseVideo()
        } else {
            playerRef.current?.playVideo()
        }
    }

    // Close only the search panel; never stop playback
    const closePanel = () => {
        setPanelOpen(false)
    }

    return (
        <div className="music-player">

            {/* Persistent hidden YouTube player */}
            <div
                ref={playerMountRef}
                aria-hidden="true"
                style={{
                    position: 'fixed',
                    left: '-10000px',
                    top: '0',
                    width: '200px',
                    height: '200px',
                    overflow: 'hidden',
                    opacity: 0,
                    pointerEvents: 'none'
                }}
            />

            {/* Navbar music controls */}
            <div className="music-player__bar">

                <button
                    type="button"
                    className="music-player__control"
                    title="Previous song"
                    aria-label="Previous song"
                    onClick={() => changeSong(-1)}
                    disabled={!playlist.length}
                >
                    <SkipBack size={16} />
                </button>

                <button
                    type="button"
                    className="music-player__control music-player__play"
                    title={isPlaying ? 'Pause music' : 'Play music'}
                    aria-label={isPlaying ? 'Pause music' : 'Play music'}
                    onClick={togglePlayback}
                >
                    {isPlaying ? <Pause size={17} /> : <Play size={17} />}
                </button>

                <button
                    type="button"
                    className="music-player__control"
                    title="Next song"
                    aria-label="Next song"
                    onClick={() => changeSong(1)}
                    disabled={!playlist.length}
                >
                    <SkipForward size={16} />
                </button>

                <button
                    type="button"
                    className="music-player__song"
                    title="Open music search"
                    onClick={() => setPanelOpen(prev => !prev)}
                >
                    {currentSong?.thumbnail ? (
                        <img
                            src={currentSong.thumbnail}
                            alt=""
                            className={`music-player__thumb ${isPlaying ? 'is-playing' : ''}`}
                        />
                    ) : (
                        <span
                            className={`music-player__thumb music-player__thumb-empty ${isPlaying ? 'is-playing' : ''}`}
                        >
                            <Music2 size={17} />
                        </span>
                    )}


                </button>
            </div>

            {/* Search modal only */}
            {panelOpen && (
                <div className="music-player__panel">

                    <div className="music-player__panel-header">
                        <div className="music-player__panel-heading">
                            <Music2 size={17} />
                            <span>YouTube Music</span>
                        </div>

                        <button
                            type="button"
                            className="music-player__close"
                            onClick={closePanel}
                            aria-label="Close music player"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form
                        className="music-player__search"
                        onSubmit={searchSongs}
                    >
                        <Search size={17} />

                        <input
                            ref={inputRef}
                            type="search"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search songs on YouTube..."
                            maxLength={100}
                        />

                        <button
                            type="submit"
                            disabled={searching || query.trim().length < 3}
                        >
                            {searching ? (
                                <LoaderCircle
                                    size={17}
                                    className="music-player__spinner"
                                />
                            ) : (
                                'Search'
                            )}
                        </button>
                    </form>

                    {currentSong && (
                        <div className="music-player__now-playing">
                            <div className="music-player__now-title">
                                {currentSong.title}
                            </div>

                            <div className="music-player__now-artist">
                                {currentSong.channelTitle}
                            </div>

                            <div className="music-player__now-artist">
                                {isPlaying ? 'Now playing' : 'Paused'}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="music-player__error">
                            {error}
                        </div>
                    )}

                    {results.length > 0 && (
                        <div className="music-player__results">
                            <div className="music-player__results-heading">
                                Search Results
                            </div>

                            {results.map((song, index) => (
                                <button
                                    type="button"
                                    key={song.videoId}
                                    className={`music-player__result ${currentSong?.videoId === song.videoId
                                            ? 'is-active'
                                            : ''
                                        }`}
                                    onClick={() => selectSong(song, index)}
                                >
                                    <img
                                        src={song.thumbnail}
                                        alt=""
                                    />

                                    <span className="music-player__result-details">
                                        <span>{song.title}</span>
                                        <small>{song.channelTitle}</small>
                                    </span>

                                    {currentSong?.videoId === song.videoId && (
                                        <span className="music-player__playing">
                                            Playing
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="music-player__footer">
                        Powered by YouTube
                    </div>
                </div>
            )}
        </div>
    )
}

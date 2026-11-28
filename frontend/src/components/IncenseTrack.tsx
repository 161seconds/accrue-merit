import { useEffect, useRef } from 'react'

const videoId = 'XruAFFeOwY8'

type YouTubePlayer = {
    getIframe: () => HTMLIFrameElement
    seekTo: (seconds: number, allowSeekAhead: boolean) => void
    playVideo: () => void
    destroy: () => void
}

type YouTubeApi = {
    Player: new (mount: HTMLElement, options: {
        host: string
        videoId: string
        playerVars: { autoplay: 1; playsinline: 1; origin: string }
        events: { onReady: (event: { target: YouTubePlayer }) => void }
    }) => YouTubePlayer
}

let loading: Promise<YouTubeApi> | undefined

function loadYouTube() {
    const page = window as Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void }
    if (page.YT?.Player) return Promise.resolve(page.YT)
    return loading ??= new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://www.youtube.com/iframe_api'
        page.onYouTubeIframeAPIReady = () => resolve(page.YT!)
        script.onerror = () => {
            loading = undefined
            script.remove()
            reject(new Error('YouTube IFrame API unavailable'))
        }
        document.head.append(script)
    })
}

export default function IncenseTrack({ playback }: { playback: number }) {
    const container = useRef<HTMLDivElement>(null)
    const player = useRef<YouTubePlayer | null>(null)

    useEffect(() => {
        let current = true
        let instance: YouTubePlayer | undefined
        loadYouTube().then(api => {
            if (!current || !container.current) return
            const mount = document.createElement('div')
            container.current.append(mount)
            instance = new api.Player(mount, {
                host: 'https://www.youtube-nocookie.com',
                videoId,
                playerVars: { autoplay: 1, playsinline: 1, origin: window.location.origin },
                events: { onReady({ target }) {
                    if (!current) return
                    player.current = target
                    target.playVideo()
                } }
            })
            instance.getIframe().title = 'Nhạc thắp nhang'
        }).catch(() => { /* The watch link remains available if the API fails to load. */ })
        return () => {
            current = false
            player.current = null
            instance?.destroy()
        }
    }, [])

    useEffect(() => {
        player.current?.seekTo(0, true)
        player.current?.playVideo()
    }, [playback])

    return (
        <div className="panel incense-track">
            <div ref={container} />
            <a className="text-link" href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">Mở trên YouTube</a>
        </div>
    )
}

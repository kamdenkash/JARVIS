import { useCallback, useEffect, useRef, useState } from 'react'

const HISTORY_KEY = 'jarvis.conversation.v1'
const HISTORY_LIMIT = 40
const NAV_LABELS = ['AI', 'SCAN', 'NAV', 'SYSTEM']

function readHistory() {
  try {
    const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(stored)
      ? stored.filter((item) =>
          item &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string',
        ).slice(-HISTORY_LIMIT)
      : []
  } catch {
    return []
  }
}

function apiUrl(path) {
  const base = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
  if (!base) {
    throw new Error('The JARVIS backend is not configured. Set VITE_API_BASE_URL and rebuild the site.')
  }
  return `${base}${path}`
}

async function requestApi(path, options = {}) {
  let response
  try {
    response = await fetch(apiUrl(path), options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error(`Could not reach the JARVIS backend: ${error.message || 'network error'}`)
  }

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error(`The JARVIS backend returned an unreadable response (HTTP ${response.status}).`)
  }
  if (!response.ok) {
    throw new Error(data.error || `The JARVIS backend request failed (HTTP ${response.status}).`)
  }
  return data
}

function jsonRequest(body) {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function speak(text, onStatusChange) {
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
    return 'Spoken responses are unavailable in this browser. The answer is still shown on screen.'
  }
  try {
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.rate = 0.95
    utterance.onstart = () => onStatusChange('SPEAKING')
    utterance.onend = () => onStatusChange('STANDBY')
    utterance.onerror = () => onStatusChange('STANDBY')
    window.speechSynthesis.speak(utterance)
    return ''
  } catch (error) {
    return `Speech could not be started: ${error.message || 'browser error'}. The answer is shown on screen.`
  }
}

function describeCaptureError(kind, error) {
  const label = kind === 'camera' ? 'Camera' : 'Microphone'
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return `${label} capture is unavailable to this app. On glasses, check software v131+, the verified developer account, Developer Mode, and that JARVIS is opened as a top-level HTTPS web app.`
  }
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return `${label} permission was denied or blocked. Allow it in the app permissions and retry from this button.`
  }
  if (error?.name === 'NotReadableError') {
    return `${label} is busy or could not be opened. Stop another capture or call, then retry.`
  }
  if (error?.name === 'OverconstrainedError') {
    return `${label} did not meet the requested settings. Retry with the device's default capture settings.`
  }
  return `${label} capture failed (${error?.name || 'unknown error'}).`
}

function explainPositionError(error) {
  if (error.code === 1) return 'Location permission was denied. Allow location in app permissions, then retry.'
  if (error.code === 2) return 'The device could not determine a location. Check location services and try again.'
  if (error.code === 3) return 'The location request timed out. Retry when the device has a better signal.'
  return 'The browser could not retrieve a location.'
}

function weatherLabel(code) {
  if (code === 0) return 'Clear'
  if ([1, 2].includes(code)) return 'Mostly clear'
  if (code === 3) return 'Overcast'
  if ([45, 48].includes(code)) return 'Fog'
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow'
  if ([95, 96, 99].includes(code)) return 'Thunderstorm'
  return 'Current conditions'
}

function distanceMeters(a, b) {
  const radians = (degrees) => (degrees * Math.PI) / 180
  const dLat = radians(b.latitude - a.latitude)
  const dLon = radians(b.longitude - a.longitude)
  const lat1 = radians(a.latitude)
  const lat2 = radians(b.latitude)
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

export default function useJarvisController() {
  const [pageIndex, setPageIndex] = useState(0)
  const [announcement, setAnnouncement] = useState('JARVIS ready. Use the Neural Band directional controls and pinch to select.')
  const [messages, setMessages] = useState(readHistory)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [speechEnabled, setSpeechEnabled] = useState(true)
  const [speechStatus, setSpeechStatus] = useState('STANDBY')
  const [cameraStatus, setCameraStatus] = useState('Camera is off. Start capture only when you are ready.')
  const [cameraStream, setCameraStream] = useState(null)
  const [visionResult, setVisionResult] = useState('')
  const [visionBusy, setVisionBusy] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState('Voice input is off.')
  const [location, setLocation] = useState(null)
  const [locationStatus, setLocationStatus] = useState('Location has not been requested.')
  const [compassStatus, setCompassStatus] = useState('Compass has not been requested.')
  const [compassActive, setCompassActive] = useState(false)
  const [destinationQuery, setDestinationQuery] = useState('')
  const [destinations, setDestinations] = useState([])
  const [destinationStatus, setDestinationStatus] = useState('')
  const [route, setRoute] = useState(null)
  const [routeStepIndex, setRouteStepIndex] = useState(0)
  const [weather, setWeather] = useState(null)
  const [weatherStatus, setWeatherStatus] = useState('Waiting for a location fix.')
  const [diagnostics, setDiagnostics] = useState(null)
  const [backendStatus, setBackendStatus] = useState('Not checked.')
  const [mapsBackendStatus, setMapsBackendStatus] = useState('Not checked.')
  const [webMcpStatus, setWebMcpStatus] = useState('Not detected.')

  const videoRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const locationWatchRef = useRef(null)
  const orientationHandlerRef = useRef(null)
  const recorderRef = useRef(null)
  const requestControllerRef = useRef(null)
  const audioStreamRef = useRef(null)
  const audioChunksRef = useRef([])
  const discardAudioRef = useRef(false)
  const routeRef = useRef(null)
  const routeStepRef = useRef(0)
  const lastWeatherRef = useRef(null)
  const lastCompassReadingRef = useRef(0)
  const pageIndexRef = useRef(pageIndex)
  pageIndexRef.current = pageIndex
  const appStateRef = useRef(null)
  appStateRef.current = {
    pageIndex,
    messages,
    location,
    compassStatus,
    weather,
    weatherStatus,
    route,
    routeStepIndex,
  }

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-HISTORY_LIMIT)))
    } catch {
      setAnnouncement('Conversation history could not be saved on this device. Messages remain available until this page closes.')
    }
  }, [messages])

  useEffect(() => {
    cameraStreamRef.current = cameraStream
    if (videoRef.current) videoRef.current.srcObject = cameraStream
  }, [cameraStream])

  useEffect(() => {
    routeRef.current = route
  }, [route])

  useEffect(() => {
    routeStepRef.current = routeStepIndex
  }, [routeStepIndex])

  const stopCamera = useCallback(() => {
    const stream = cameraStreamRef.current
    if (stream) stream.getTracks().forEach((track) => track.stop())
    cameraStreamRef.current = null
    setCameraStream(null)
    setVisionBusy(false)
  }, [])

  const stopLocation = useCallback(() => {
    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current)
      locationWatchRef.current = null
      setLocation(null)
      setLocationStatus('Location paused because the navigation screen was left or the app was hidden.')
    }
  }, [])

  const stopCompass = useCallback(() => {
    const wasActive = Boolean(orientationHandlerRef.current)
    if (orientationHandlerRef.current) {
      window.removeEventListener('deviceorientation', orientationHandlerRef.current)
      window.removeEventListener('deviceorientationabsolute', orientationHandlerRef.current)
      orientationHandlerRef.current = null
    }
    setCompassActive(false)
    if (wasActive) setCompassStatus('Compass stopped.')
  }, [])

  const stopVoice = useCallback((discard = true) => {
    discardAudioRef.current = discard
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    } else if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop())
      audioStreamRef.current = null
    }
  }, [])

  const stopNavigationSensors = useCallback(() => {
    stopLocation()
    stopCompass()
    setLocationStatus('Location and compass stopped.')
  }, [stopCompass, stopLocation])

  useEffect(() => {
    if (pageIndex !== 1 || document.hidden) stopCamera()
    if (pageIndex !== 0 || document.hidden) stopVoice(true)
    if (pageIndex !== 2 || document.hidden) {
      stopLocation()
      stopCompass()
    }
  }, [pageIndex, stopCamera, stopCompass, stopLocation, stopVoice])

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        stopCamera()
        stopVoice(true)
        stopLocation()
        stopCompass()
      }
    }
    window.addEventListener('pagehide', onVisibilityChange)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', onVisibilityChange)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stopCamera()
      stopVoice(true)
      stopLocation()
      stopCompass()
      requestControllerRef.current?.abort()
      window.speechSynthesis?.cancel()
    }
  }, [stopCamera, stopCompass, stopLocation, stopVoice])

  useEffect(() => {
    if (!cameraStream) return
    const ended = () => {
      if (cameraStreamRef.current === cameraStream) {
        setCameraStatus('Camera capture ended. Start it again only when needed.')
        stopCamera()
      }
    }
    cameraStream.getTracks().forEach((track) => track.addEventListener('ended', ended))
    return () => cameraStream.getTracks().forEach((track) => track.removeEventListener('ended', ended))
  }, [cameraStream, stopCamera])

  useEffect(() => {
    if (!location || pageIndex !== 2) return
    const { latitude, longitude } = location.coords
    const rounded = `${latitude.toFixed(2)},${longitude.toFixed(2)}`
    const last = lastWeatherRef.current
    if (last?.rounded === rounded && Date.now() - last.at < 15 * 60 * 1000) return
    lastWeatherRef.current = { rounded, at: Date.now() }
    const controller = new AbortController()
    setWeatherStatus('Loading live weather from Open-Meteo…')
    const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) })
    requestApi(`/api/weather?${query}`, { signal: controller.signal })
      .then((data) => {
        if (!data.current) throw new Error('Weather service did not return current conditions.')
        setWeather({
          temperature: data.current.temperature_2m,
          feelsLike: data.current.apparent_temperature,
          humidity: data.current.relative_humidity_2m,
          wind: data.current.wind_speed_10m,
          description: weatherLabel(data.current.weather_code),
          time: data.current.time,
        })
        setWeatherStatus('Live conditions received.')
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setWeatherStatus(`Weather unavailable: ${error.message}`)
      })
    return () => controller.abort()
  }, [location, pageIndex])

  useEffect(() => {
    if (!document.modelContext?.registerTool) {
      setWebMcpStatus('WebMCP is unavailable or disabled on this device.')
      return
    }
    const controller = new AbortController()
    const register = async (tool) => {
      try {
        await document.modelContext.registerTool(tool, { signal: controller.signal })
        if (!controller.signal.aborted) {
          setWebMcpStatus(`WebMCP registered ${tool.name}.`)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(`WebMCP registration failed for ${tool.name}`, error)
          setWebMcpStatus(`Could not register ${tool.name}: ${error.message || 'registration error'}`)
        }
      }
    }
    const tools = [
      {
        name: 'jarvis_get_status',
        description: 'Read the current JARVIS screen, live location, compass, weather, and active route status.',
        inputSchema: { type: 'object', properties: {} },
        execute: async () => JSON.stringify({
          screen: NAV_LABELS[appStateRef.current.pageIndex] || 'JARVIS',
          location: appStateRef.current.location
            ? {
                latitude: appStateRef.current.location.coords.latitude,
                longitude: appStateRef.current.location.coords.longitude,
              }
            : null,
          compass: appStateRef.current.compassStatus,
          weather: appStateRef.current.weather
            ? `${appStateRef.current.weather.description}, ${appStateRef.current.weather.temperature}°`
            : appStateRef.current.weatherStatus,
          destination: appStateRef.current.route?.destination || null,
          currentInstruction: appStateRef.current.route?.steps?.[appStateRef.current.routeStepIndex]?.instruction || null,
        }),
      },
      {
        name: 'jarvis_ask_assistant',
        description: 'Ask JARVIS a question using the active conversation history.',
        inputSchema: {
          type: 'object',
          properties: { question: { type: 'string', description: 'The question to ask JARVIS.' } },
          required: ['question'],
        },
        execute: async (input) => {
          if (typeof input.question !== 'string' || !input.question.trim()) {
            return JSON.stringify({ error: true, message: 'A question is required.' })
          }
          const data = await requestApi('/api/chat', jsonRequest({
            messages: [...appStateRef.current.messages.slice(-10), { role: 'user', content: input.question.trim() }],
          }))
          const answer = data.answer
          if (typeof answer !== 'string' || !answer.trim()) {
            return JSON.stringify({ error: true, message: 'The assistant returned no answer.' })
          }
          setMessages((current) => [...current, { role: 'user', content: input.question.trim() }, { role: 'assistant', content: answer }].slice(-HISTORY_LIMIT))
          setAnnouncement('JARVIS replied to the Meta AI request.')
          return JSON.stringify({ summary: answer.slice(0, 500) })
        },
      },
    ]
    tools.forEach((tool) => void register(tool))
    setWebMcpStatus('Registering JARVIS status and assistant tools…')
    return () => controller.abort()
  }, [])

  const sendMessage = useCallback(async (value) => {
    const content = value.trim()
    if (!content || sending) return
    const userMessage = { role: 'user', content }
    const conversation = [...messages, userMessage].slice(-HISTORY_LIMIT)
    setMessages(conversation)
    setDraft('')
    setSending(true)
    const controller = new AbortController()
    requestControllerRef.current = controller
    setAnnouncement('Sending your question to the secure JARVIS backend…')
    try {
      const data = await requestApi('/api/chat', {
        ...jsonRequest({
          messages: conversation.slice(-16).map(({ role, content: messageContent }) => ({
            role,
            content: messageContent,
          })),
        }),
        signal: controller.signal,
      })
      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('The assistant returned an empty answer.')
      }
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }].slice(-HISTORY_LIMIT))
      setAnnouncement('JARVIS response received.')
      if (speechEnabled) {
        const speechError = speak(data.answer, setSpeechStatus)
        if (speechError) setAnnouncement(speechError)
      }
    } catch (error) {
      setAnnouncement(error.name === 'AbortError'
        ? 'Request cancelled.'
        : `Assistant request failed: ${error.message}`)
    } finally {
      if (requestControllerRef.current === controller) requestControllerRef.current = null
      setSending(false)
    }
  }, [messages, sending, speechEnabled])

  const stopAssistant = useCallback(() => {
    requestControllerRef.current?.abort()
    requestControllerRef.current = null
    stopVoice(true)
    window.speechSynthesis?.cancel()
    setSpeechStatus('STANDBY')
    setAnnouncement('JARVIS audio and active request stopped.')
  }, [stopVoice])

  const startCamera = async () => {
    if (!window.isSecureContext) {
      setCameraStatus('Camera access requires HTTPS.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('This browser does not provide camera capture.')
      return
    }
    if (audioStreamRef.current) {
      setCameraStatus('Stop microphone capture before starting the camera.')
      return
    }
    setCameraStatus('Requesting camera permission…')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (pageIndexRef.current !== 1 || document.hidden) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      cameraStreamRef.current = stream
      setCameraStream(stream)
      setCameraStatus('Camera live. A still frame is sent only when you choose Recognize object.')
    } catch (error) {
      setCameraStatus(describeCaptureError('camera', error))
    }
  }

  const recognizeObject = async () => {
    const video = videoRef.current
    if (!cameraStreamRef.current || !video?.videoWidth || !video.videoHeight) {
      setCameraStatus('No camera frame is ready. Start the camera and wait for a live preview.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    if (!blob) {
      setCameraStatus('The current camera frame could not be captured.')
      return
    }
    setVisionBusy(true)
    setVisionResult('')
    setCameraStatus('Sending one still image to the configured vision model. The frame is not saved by JARVIS.')
    try {
      const image = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('The captured image could not be read.'))
        reader.readAsDataURL(blob)
      })
      const data = await requestApi('/api/vision', jsonRequest({ image }))
      if (typeof data.description !== 'string' || !data.description.trim()) {
        throw new Error('The vision model returned no description.')
      }
      setVisionResult(data.description)
      setCameraStatus('Object recognition complete. The still image was processed and not stored by JARVIS.')
    } catch (error) {
      setCameraStatus(`Object recognition failed: ${error.message}`)
    } finally {
      setVisionBusy(false)
    }
  }

  const startVoiceInput = async () => {
    if (!window.isSecureContext) {
      setVoiceStatus('Microphone access requires HTTPS.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== 'function') {
      setVoiceStatus('This browser does not support microphone recording for voice input.')
      return
    }
    if (cameraStreamRef.current) {
      setVoiceStatus('Stop camera capture before starting the microphone.')
      return
    }
    setVoiceStatus('Requesting microphone permission…')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      if (pageIndexRef.current !== 0 || document.hidden) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      audioStreamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported?.(type))
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      recorderRef.current = recorder
      audioChunksRef.current = []
      discardAudioRef.current = false
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      })
      recorder.addEventListener('stop', async () => {
        stream.getTracks().forEach((track) => track.stop())
        audioStreamRef.current = null
        recorderRef.current = null
        if (discardAudioRef.current) {
          audioChunksRef.current = []
          return
        }
        const audio = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        audioChunksRef.current = []
        if (!audio.size) {
          setVoiceStatus('No audio was captured. Try again and speak clearly.')
          return
        }
        setVoiceStatus('Transcribing your voice securely…')
        const form = new FormData()
        form.append('audio', audio, 'voice.webm')
        try {
          const data = await requestApi('/api/transcribe', { method: 'POST', body: form })
          if (typeof data.text !== 'string' || !data.text.trim()) {
            throw new Error('The transcription service returned no text.')
          }
          if (pageIndexRef.current === 0 && !document.hidden) setDraft(data.text.trim())
          setVoiceStatus('Transcription ready. Review the text and pinch Send to continue.')
        } catch (error) {
          setVoiceStatus(`Voice transcription failed: ${error.message}`)
        }
      }, { once: true })
      recorder.start()
      setVoiceStatus('Recording. Press Stop voice input when you are done speaking.')
    } catch (error) {
      setVoiceStatus(describeCaptureError('microphone', error))
    }
  }

  const searchDestinations = async () => {
    const query = destinationQuery.trim()
    if (query.length < 2) {
      setDestinationStatus('Enter at least two characters to search.')
      return
    }
    setDestinationStatus('Searching Google Places…')
    setDestinations([])
    setRoute(null)
    try {
      const data = await requestApi('/api/places', jsonRequest({
        input: query,
        location: location
          ? { latitude: location.coords.latitude, longitude: location.coords.longitude }
          : null,
      }))
      const results = Array.isArray(data.results) ? data.results : []
      setDestinations(results)
      setDestinationStatus(results.length ? `${results.length} destination options.` : 'No destinations found.')
    } catch (error) {
      setDestinationStatus(`Destination search failed: ${error.message}`)
    }
  }

  const getDirections = async (destination) => {
    if (!location) {
      setDestinationStatus('Request a live location fix before getting directions.')
      return
    }
    setDestinationStatus(`Calculating walking directions to ${destination.text}…`)
    try {
      const data = await requestApi('/api/directions', jsonRequest({
        origin: {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        },
        destinationId: destination.placeId,
      }))
      if (!data.route || !Array.isArray(data.route.steps) || data.route.steps.length === 0) {
        throw new Error('The routing service returned no walking steps.')
      }
      setRoute({ ...data.route, destination: destination.text })
      setRouteStepIndex(0)
      setDestinationStatus(`Walking directions ready for ${destination.text}.`)
      setAnnouncement(`Walking directions ready for ${destination.text}.`)
    } catch (error) {
      setDestinationStatus(`Directions unavailable: ${error.message}`)
    }
  }

  const startLocation = () => {
    if (!window.isSecureContext) {
      setLocationStatus('Location access requires HTTPS.')
      return
    }
    if (!navigator.geolocation?.watchPosition) {
      setLocationStatus('This browser does not provide the Geolocation API.')
      return
    }
    if (locationWatchRef.current !== null) {
      setLocationStatus('Live location is already active.')
      return
    }
    setLocationStatus('Waiting for location permission and a live position fix…')
    locationWatchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setLocation(position)
        setLocationStatus(`Live fix · accuracy ±${Math.round(position.coords.accuracy)} m`)
        const currentRoute = routeRef.current
        const stepIndex = routeStepRef.current
        const step = currentRoute?.steps?.[stepIndex]
        if (step?.endLocation) {
          const distance = distanceMeters(
            { latitude: position.coords.latitude, longitude: position.coords.longitude },
            step.endLocation,
          )
          if (distance <= 25 && stepIndex < currentRoute.steps.length - 1) {
            setRouteStepIndex(stepIndex + 1)
            setAnnouncement('You are near the next turn.')
          }
        }
      },
      (error) => setLocationStatus(explainPositionError(error)),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
  }

  const startCompass = async () => {
    if (!window.isSecureContext) {
      setCompassStatus('Compass sensor access requires HTTPS.')
      return
    }
    const Orientation = /** @type {typeof DeviceOrientationEvent & {requestPermission?: () => Promise<string>}} */ (
      window.DeviceOrientationEvent
    )
    if (!Orientation) {
      setCompassStatus('This browser does not expose the Device Orientation API.')
      return
    }
    if (compassActive) {
      setCompassStatus('Compass sensor is already active.')
      return
    }
    if (typeof Orientation.requestPermission === 'function') {
      try {
        const permission = await Orientation.requestPermission()
        if (permission !== 'granted') {
          setCompassStatus('Compass permission was denied. Allow motion/orientation access, then retry.')
          return
        }
      } catch (error) {
        setCompassStatus(`Compass permission request failed: ${error.message || 'browser error'}`)
        return
      }
    }
    const handler = (event) => {
      let heading
      if (Number.isFinite(event.webkitCompassHeading)) {
        heading = event.webkitCompassHeading
      } else if (event.absolute === true && Number.isFinite(event.alpha)) {
        const angle = window.screen.orientation?.angle ?? window.orientation ?? 0
        heading = (360 - event.alpha + angle + 360) % 360
      }
      if (!Number.isFinite(heading)) {
        setCompassStatus(event.alpha == null ? 'No compass sensor data.' : 'No absolute heading is available.')
        return
      }
      const now = Date.now()
      if (now - lastCompassReadingRef.current < 100) return
      lastCompassReadingRef.current = now
      const normalized = (heading + 360) % 360
      const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(normalized / 45) % 8]
      setCompassStatus(`${direction} · ${Math.round(normalized)}°`)
    }
    orientationHandlerRef.current = handler
    window.addEventListener('deviceorientation', handler)
    window.addEventListener('deviceorientationabsolute', handler)
    setCompassActive(true)
    setCompassStatus('Compass active. Waiting for an absolute heading…')
  }

  const runDiagnostics = async () => {
    const rows = [
      ['Secure context', window.isSecureContext ? 'Available' : 'Unavailable · HTTPS required'],
      ['Geolocation', navigator.geolocation?.watchPosition ? 'Available · permission is action-gated' : 'Unsupported'],
      ['Camera capture', navigator.mediaDevices?.getUserMedia ? 'API available · hardware permission not yet checked' : 'Unsupported'],
      ['Microphone capture', navigator.mediaDevices?.getUserMedia ? 'API available · hardware permission not yet checked' : 'Unsupported'],
      ['Orientation sensor', window.DeviceOrientationEvent ? 'Available · permission is action-gated' : 'Unsupported'],
      ['Speech output', 'speechSynthesis' in window ? 'Available' : 'Unsupported'],
      ['Voice recording', typeof window.MediaRecorder === 'function' ? 'Available' : 'Unsupported'],
      ['WebMCP', document.modelContext?.registerTool ? 'Available' : 'Unavailable or disabled'],
    ]
    if (navigator.permissions?.query) {
      const permissionChecks = [
        { name: 'Geolocation permission', descriptor: /** @type {PermissionDescriptor} */ ({ name: 'geolocation' }) },
        { name: 'Camera permission', descriptor: /** @type {PermissionDescriptor} */ ({ name: 'camera' }) },
        { name: 'Microphone permission', descriptor: /** @type {PermissionDescriptor} */ ({ name: 'microphone' }) },
      ]
      for (const { name, descriptor } of permissionChecks) {
        try {
          const result = await navigator.permissions.query(descriptor)
          rows.push([name, result.state])
        } catch {
          rows.push([name, 'Permission query unsupported by this browser'])
        }
      }
    }
    setDiagnostics(rows)
    setBackendStatus('Checking secure backend configuration…')
    try {
      const data = await requestApi('/api/health')
      setBackendStatus(data.aiConfigured ? 'AI service configured' : 'AI key missing')
      setMapsBackendStatus(data.mapsConfigured ? 'Maps services configured' : 'Maps key missing')
    } catch (error) {
      setBackendStatus(error.message)
      setMapsBackendStatus(error.message)
    }
  }

  return {
    pageIndex,
    setPageIndex,
    messages,
    announcement,
    draft,
    setDraft,
    sending,
    sendMessage,
    recorderRef,
    stopVoice,
    startVoiceInput,
    speechEnabled,
    setSpeechEnabled,
    speechStatus,
    stopAssistant,
    voiceStatus,
    cameraStream,
    videoRef,
    cameraStatus,
    visionBusy,
    visionResult,
    startCamera,
    stopCamera,
    recognizeObject,
    location,
    locationStatus,
    locationWatchRef,
    compassStatus,
    compassActive,
    startLocation,
    startCompass,
    stopNavigationSensors,
    weather,
    weatherStatus,
    destinationQuery,
    setDestinationQuery,
    searchDestinations,
    destinationStatus,
    destinations,
    getDirections,
    route,
    routeStepIndex,
    runDiagnostics,
    backendStatus,
    mapsBackendStatus,
    webMcpStatus,
    diagnostics,
  }
}

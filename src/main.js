const byId = (id) => document.getElementById(id)
const buttons = [...document.querySelectorAll('.controls button')]
const modeButtons = [...document.querySelectorAll('[data-mode]')]
const feedback = byId('feedback')
const locationStatus = byId('location-status')
const compassStatus = byId('compass-status')
const cameraStatus = byId('camera-status')
const microphoneStatus = byId('microphone-status')

let audioContext
let compassListening = false
let compassTimeout

function setFeedback(message) {
  feedback.textContent = message
}

function updateClock() {
  const now = new Date()
  byId('clock').textContent = now.toLocaleTimeString()
  byId('date').textContent = now.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function playAudioFallback() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) {
    setFeedback('Speech synthesis is unavailable, and this browser has no audio playback API.')
    return
  }

  try {
    audioContext ??= new AudioContextClass()
    const playCue = () => {
      const start = audioContext.currentTime
      const oscillator = audioContext.createOscillator()
      const gain = audioContext.createGain()

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(660, start)
      oscillator.frequency.setValueAtTime(880, start + 0.12)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
      oscillator.connect(gain)
      gain.connect(audioContext.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.32)
      setFeedback('Speech is unavailable; a short audio cue played instead.')
    }

    if (audioContext.state === 'suspended') {
      audioContext.resume().then(playCue).catch(() => {
        setFeedback('Speech and audio playback are blocked by this browser.')
      })
    } else {
      playCue()
    }
  } catch {
    setFeedback('Speech is unavailable, and the audio fallback could not start.')
  }
}

function speak(message) {
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
    playAudioFallback()
    return
  }

  try {
    const utterance = new window.SpeechSynthesisUtterance(message)
    utterance.rate = 0.9
    utterance.pitch = 0.8
    utterance.lang = 'en-GB'
    utterance.onerror = playAudioFallback
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  } catch {
    playAudioFallback()
  }
}

function changeMode(mode) {
  const copy = {
    HOME: ['JARVIS', 'SYSTEM READY', 'Welcome back. JARVIS interface ready.'],
    SCAN: ['VISION', 'CAMERA ACCESS IS USER-CONTROLLED', 'Vision mode selected. Use the camera control to check access.'],
    NAV: ['NAVIGATION', 'LOCATION AND COMPASS AVAILABLE ON REQUEST', 'Navigation mode selected. Request location or compass access when needed.'],
    INFO: ['SYSTEM', 'JARVIS WEB APP 0.3', 'JARVIS version zero point three. Browser capability checks are active.'],
  }[mode]

  if (!copy) return

  byId('mode').textContent = mode
  byId('title').textContent = copy[0]
  byId('subtitle').textContent = copy[1]
  modeButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  })
  byId('home-button').setAttribute('aria-pressed', String(mode === 'HOME'))
  setFeedback(copy[1])
  speak(copy[2])
}

function locationErrorMessage(error) {
  if (error.code === 1) {
    return 'Location permission was denied. Allow location access in browser settings, then try again.'
  }
  if (error.code === 2) {
    return 'The browser could not determine a location. Check device location services and try again.'
  }
  if (error.code === 3) {
    return 'The location request timed out. Move to a location with a better signal and retry.'
  }
  return 'The browser could not retrieve a location.'
}

function requestLocation() {
  if (!window.isSecureContext) {
    locationStatus.textContent = 'HTTPS REQUIRED'
    setFeedback('Location access requires a secure HTTPS page.')
    return
  }
  if (typeof navigator.geolocation?.getCurrentPosition !== 'function') {
    locationStatus.textContent = 'UNSUPPORTED'
    setFeedback('This browser does not provide the Geolocation API.')
    return
  }

  locationStatus.textContent = 'REQUESTING…'
  setFeedback('Waiting for browser location permission and a position fix.')
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude, accuracy } = position.coords
      locationStatus.textContent = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
      setFeedback(
        `Location received from the browser provider (accuracy ±${Math.round(accuracy)} m). The provider may use GNSS, Wi-Fi, or network data.`,
      )
    },
    (error) => {
      locationStatus.textContent = error.code === error.PERMISSION_DENIED ? 'PERMISSION DENIED' : 'NO FIX'
      setFeedback(locationErrorMessage(error))
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
  )
}

function headingDirection(degrees) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
    Math.round(degrees / 45) % 8
  ]
}

function handleOrientation(event) {
  let heading
  if (Number.isFinite(event.webkitCompassHeading)) {
    heading = event.webkitCompassHeading
  } else if (event.absolute === true && Number.isFinite(event.alpha)) {
    const screenAngle = window.screen.orientation?.angle ?? window.orientation ?? 0
    heading = (360 - event.alpha + screenAngle + 360) % 360
  }

  if (!Number.isFinite(heading)) {
    compassStatus.textContent = event.alpha == null ? 'NO SENSOR DATA' : 'NO ABSOLUTE HEADING'
    return
  }

  clearTimeout(compassTimeout)
  const normalizedHeading = (heading + 360) % 360
  compassStatus.textContent = `${headingDirection(normalizedHeading)} ${Math.round(normalizedHeading)}°`
}

async function startCompass() {
  if (!window.isSecureContext) {
    compassStatus.textContent = 'HTTPS REQUIRED'
    setFeedback('Compass sensor access requires a secure HTTPS page.')
    return
  }

  const OrientationEvent = window.DeviceOrientationEvent
  if (!OrientationEvent) {
    compassStatus.textContent = 'UNSUPPORTED'
    setFeedback('This browser does not expose the Device Orientation API.')
    return
  }

  if (compassListening) {
    setFeedback('Compass listener is already active.')
    return
  }

  if (typeof OrientationEvent.requestPermission === 'function') {
    try {
      const permission = await OrientationEvent.requestPermission()
      if (permission !== 'granted') {
        compassStatus.textContent = 'PERMISSION DENIED'
        setFeedback('Compass permission was denied. Allow motion/orientation access in browser settings.')
        return
      }
    } catch (error) {
      compassStatus.textContent = 'PERMISSION ERROR'
      setFeedback(`Compass permission could not be requested: ${error.message || 'browser error'}`)
      return
    }
  }

  compassListening = true
  compassStatus.textContent = 'WAITING FOR SENSOR'
  window.addEventListener('deviceorientation', handleOrientation)
  compassTimeout = window.setTimeout(() => {
    if (compassStatus.textContent === 'WAITING FOR SENSOR') {
      compassStatus.textContent = 'NO SENSOR DATA'
      setFeedback('No compass data arrived. This device or browser may not expose an absolute heading.')
    }
  }, 5000)
  setFeedback('Compass access requested. Waiting for an absolute device heading.')
}

function mediaErrorMessage(kind, error) {
  const deviceName = kind === 'camera' ? 'camera' : 'microphone'
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
    return `${deviceName[0].toUpperCase()}${deviceName.slice(1)} permission was denied or blocked. Allow it in browser settings, then retry.`
  }
  if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
    return `No ${deviceName} is available to this browser.`
  }
  if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
    return `The ${deviceName} is busy or could not be opened. Close other apps using it and retry.`
  }
  return `The ${deviceName} access check failed (${error.name || 'unknown error'}).`
}

async function checkMediaAccess(kind) {
  const status = kind === 'camera' ? cameraStatus : microphoneStatus
  const deviceName = kind === 'camera' ? 'Camera' : 'Microphone'

  if (!window.isSecureContext) {
    status.textContent = 'HTTPS REQUIRED'
    setFeedback(`${deviceName} access requires a secure HTTPS page.`)
    return
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = 'UNSUPPORTED'
    setFeedback(`This browser does not provide getUserMedia for ${deviceName.toLowerCase()} access.`)
    return
  }

  status.textContent = 'REQUESTING…'
  setFeedback(`Requesting ${deviceName.toLowerCase()} permission. The temporary stream will stop immediately after the check.`)
  try {
    const stream = await navigator.mediaDevices.getUserMedia(
      kind === 'camera' ? { video: true, audio: false } : { video: false, audio: true },
    )
    stream.getTracks().forEach((track) => track.stop())
    status.textContent = 'GRANTED · STOPPED'
    setFeedback(`${deviceName} permission granted. Capability check complete; stream stopped without recording or storing media.`)
  } catch (error) {
    status.textContent = error.name === 'NotAllowedError' ? 'PERMISSION DENIED' : 'UNAVAILABLE'
    setFeedback(mediaErrorMessage(kind, error))
  }
}

function focusButton(button) {
  buttons.forEach((item) => item.classList.toggle('is-selected', item === button))
  button.focus({ preventScroll: true })
}

document.addEventListener('keydown', (event) => {
  const current = event.target.closest?.('.controls button')
  if (!current) return

  const row = Number(current.dataset.row)
  const col = Number(current.dataset.col)
  let target

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    const delta = event.key === 'ArrowLeft' ? -1 : 1
    const nextCol = (col + delta + 4) % 4
    target = buttons.find((button) => Number(button.dataset.row) === row && Number(button.dataset.col) === nextCol)
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    const nextRow = row === 0 ? 1 : 0
    target = buttons.find((button) => Number(button.dataset.row) === nextRow && Number(button.dataset.col) === col)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    current.click()
    return
  }

  if (target) focusButton(target)
})

buttons.forEach((button) => {
  button.addEventListener('focus', () => {
    buttons.forEach((item) => item.classList.toggle('is-selected', item === button))
  })
})

byId('home-button').addEventListener('click', () => changeMode('HOME'))
modeButtons.forEach((button) => {
  button.addEventListener('click', () => changeMode(button.dataset.mode))
})
byId('locate-button').addEventListener('click', requestLocation)
byId('compass-button').addEventListener('click', startCompass)
byId('camera-button').addEventListener('click', () => checkMediaAccess('camera'))
byId('microphone-button').addEventListener('click', () => checkMediaAccess('microphone'))

updateClock()
window.setInterval(updateClock, 1000)
focusButton(byId('home-button'))

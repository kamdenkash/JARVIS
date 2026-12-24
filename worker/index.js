const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' }
const MAX_JSON_BYTES = 6_000_000
const MAX_AUDIO_BYTES = 20_000_000

function response(body, status, origin) {
  const headers = new Headers(jsonHeaders)
  headers.set('Cache-Control', 'no-store')
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Vary', 'Origin')
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type')
    headers.set('Access-Control-Max-Age', '86400')
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin')
  const allowList = (env.ALLOWED_ORIGINS || 'https://kamdenkash.github.io')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return origin && allowList.includes(origin) ? origin : null
}

async function readJson(request) {
  const length = Number(request.headers.get('Content-Length') || 0)
  if (length > MAX_JSON_BYTES) throw new Error('Request is too large.')
  const text = await request.text()
  if (text.length > MAX_JSON_BYTES) throw new Error('Request is too large.')
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Request body must be valid JSON.')
  }
}

function required(env, name) {
  const value = env[name]
  if (!value) throw new Error(`${name} is not configured on the secure backend.`)
  return value
}

async function openAiRequest(env, body) {
  const key = required(env, 'OPENAI_API_KEY')
  const result = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!result.ok) {
    throw new Error(`AI provider request failed (HTTP ${result.status}). Check the backend key, model access, and provider quota.`)
  }
  return result.json()
}

async function chat(request, env) {
  const body = await readJson(request)
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 16) {
    throw new Error('Provide between 1 and 16 recent conversation messages.')
  }
  const messages = body.messages.map((item) => {
    if (!item || !['user', 'assistant'].includes(item.role) ||
        typeof item.content !== 'string' || !item.content.trim() || item.content.length > 4000) {
      throw new Error('Each message must have a user or assistant role and contain 1–4000 characters.')
    }
    return { role: item.role, content: item.content }
  })
  const data = await openAiRequest(env, {
    model: env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: 'You are JARVIS, a capable, warm, discreet assistant for a wearable display. Speak in polished British English, keep answers concise for spoken playback, and address the user as sir only when it sounds natural. Do not claim to have sensed, researched, or done anything unless the app provides that information.',
      },
      ...messages,
    ],
    max_tokens: 400,
  })
  const answer = data.choices?.[0]?.message?.content
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('The AI provider returned no answer.')
  return { answer: answer.trim() }
}

async function research(request, env) {
  const body = await readJson(request)
  if (typeof body.query !== 'string' || !body.query.trim() || body.query.length > 1000) {
    throw new Error('Provide a research question between 1 and 1000 characters.')
  }
  const key = required(env, 'OPENAI_API_KEY')
  const result = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: env.OPENAI_RESEARCH_MODEL || 'gpt-4.1-mini',
      tools: [{ type: 'web_search' }],
      tool_choice: 'auto',
      input: [
        {
          role: 'system',
          content: 'Research the user’s question using current web sources. Give a concise, factual summary and distinguish sourced facts from uncertainty.',
        },
        { role: 'user', content: body.query.trim() },
      ],
      max_output_tokens: 500,
    }),
  })
  if (!result.ok) {
    throw new Error(`OpenAI web research failed (HTTP ${result.status}). Check research model access, web search availability, backend key, and quota.`)
  }
  const data = await result.json()
  const answer = data.output_text || (data.output || [])
    .flatMap((item) => item.content || [])
    .filter((item) => item.type === 'output_text')
    .map((item) => item.text)
    .join('\n')
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('Web research returned no answer.')
  const sources = (data.output || [])
    .flatMap((item) => item.content || [])
    .flatMap((item) => item.annotations || [])
    .filter((item) => item.type === 'url_citation' && typeof item.url === 'string')
    .map(({ title, url }) => ({ title: title || url, url }))
    .filter((item, index, all) => all.findIndex((candidate) => candidate.url === item.url) === index)
    .slice(0, 5)
  return { answer: answer.trim(), sources }
}

async function speech(request, env, origin) {
  const body = await readJson(request)
  if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000) {
    throw new Error('Provide text between 1 and 4000 characters for speech.')
  }
  const result = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${required(env, 'OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts',
      voice: env.OPENAI_TTS_VOICE || 'ash',
      input: body.text.trim(),
      instructions: 'Speak in a calm, refined British English accent. Sound natural, composed, and clear. Address the listener as sir only when the text does so.',
      response_format: 'mp3',
    }),
  })
  if (!result.ok) {
    throw new Error(`OpenAI speech generation failed (HTTP ${result.status}). Check text-to-speech model access, backend key, and quota.`)
  }
  const headers = new Headers({
    'Content-Type': result.headers.get('Content-Type') || 'audio/mpeg',
    'Cache-Control': 'no-store',
  })
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Vary', 'Origin')
  }
  return new Response(result.body, { status: 200, headers })
}

async function vision(request, env) {
  const body = await readJson(request)
  if (typeof body.image !== 'string' || body.image.length > 5_500_000 ||
      !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(body.image)) {
    throw new Error('A JPEG, PNG, or WebP still image under 4 MB is required.')
  }
  const data = await openAiRequest(env, {
    model: env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: 'Identify the main visible object and describe useful details in two concise sentences. Do not infer identity, sensitive traits, or facts not visible in the image.' },
        { type: 'image_url', image_url: { url: body.image, detail: 'low' } },
      ],
    }],
    max_tokens: 180,
  })
  const description = data.choices?.[0]?.message?.content
  if (typeof description !== 'string' || !description.trim()) throw new Error('The vision model returned no description.')
  return { description: description.trim() }
}

async function transcribe(request, env) {
  const length = Number(request.headers.get('Content-Length') || 0)
  if (length > MAX_AUDIO_BYTES) throw new Error('Audio request exceeds the 20 MB limit.')
  const input = await request.formData()
  const audio = input.get('audio')
  if (!(audio instanceof File) || !audio.size || audio.size > MAX_AUDIO_BYTES) {
    throw new Error('A non-empty audio recording under 20 MB is required.')
  }
  const forwarded = new FormData()
  forwarded.set('file', audio, audio.name || 'voice.webm')
  forwarded.set('model', 'whisper-1')
  const result = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${required(env, 'OPENAI_API_KEY')}` },
    body: forwarded,
  })
  if (!result.ok) {
    throw new Error(`Transcription provider request failed (HTTP ${result.status}). Check the backend key, audio format, and provider quota.`)
  }
  const data = await result.json()
  if (typeof data.text !== 'string' || !data.text.trim()) throw new Error('The transcription provider returned no text.')
  return { text: data.text.trim() }
}

async function places(request, env) {
  const body = await readJson(request)
  if (typeof body.input !== 'string' || body.input.trim().length < 2 || body.input.length > 160) {
    throw new Error('Enter a destination between 2 and 160 characters.')
  }
  const payload = { input: body.input.trim() }
  if (body.location && Number.isFinite(body.location.latitude) && Number.isFinite(body.location.longitude)) {
    payload.locationBias = {
      circle: {
        center: { latitude: body.location.latitude, longitude: body.location.longitude },
        radius: 5000,
      },
    }
  }
  const result = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': required(env, 'GOOGLE_MAPS_API_KEY'),
      'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
    },
    body: JSON.stringify(payload),
  })
  if (!result.ok) {
    throw new Error(`Google Places request failed (HTTP ${result.status}). Check API enablement, billing, key restrictions, and quota.`)
  }
  const data = await result.json()
  return {
    results: (data.suggestions || [])
      .map((item) => item.placePrediction)
      .filter((item) => item?.placeId && item?.text?.text)
      .slice(0, 5)
      .map((item) => ({ placeId: item.placeId, text: item.text.text })),
  }
}

async function directions(request, env) {
  const body = await readJson(request)
  const { latitude, longitude } = body.origin || {}
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('A valid live origin coordinate is required.')
  }
  if (typeof body.destinationId !== 'string' || !/^[A-Za-z0-9_-]{5,300}$/.test(body.destinationId)) {
    throw new Error('Select a valid destination from the search results.')
  }
  const result = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': required(env, 'GOOGLE_MAPS_API_KEY'),
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction.instructions,routes.legs.steps.endLocation',
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude, longitude } } },
      destination: { placeId: body.destinationId },
      travelMode: 'WALK',
      languageCode: 'en',
      units: 'METRIC',
    }),
  })
  if (!result.ok) {
    throw new Error(`Google Routes request failed (HTTP ${result.status}). Check the Routes API, billing, key restrictions, and quota.`)
  }
  const data = await result.json()
  const path = data.routes?.[0]
  const leg = path?.legs?.[0]
  const steps = (leg?.steps || [])
    .map((step) => ({
      instruction: step.navigationInstruction?.instructions,
      distanceMeters: step.distanceMeters,
      distance: `${Math.round(step.distanceMeters || 0)} m`,
      endLocation: step.endLocation?.latLng,
    }))
    .filter((step) => step.instruction && step.endLocation &&
      Number.isFinite(step.endLocation.latitude) && Number.isFinite(step.endLocation.longitude))
  if (!path || !steps.length) throw new Error('Google Routes returned no usable walking instructions.')
  return {
    route: {
      destination: 'Selected destination',
      distance: `${(path.distanceMeters / 1000).toFixed(1)} km`,
      duration: path.duration || 'Duration unavailable',
      steps,
    },
  }
}

async function currentWeather(url) {
  const latitude = Number(url.searchParams.get('latitude'))
  const longitude = Number(url.searchParams.get('longitude'))
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Valid latitude and longitude are required for weather.')
  }
  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    timezone: 'auto',
  })
  const result = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`)
  if (!result.ok) throw new Error(`Open-Meteo request failed (HTTP ${result.status}).`)
  const data = await result.json()
  if (!data.current) throw new Error('Open-Meteo returned no current conditions.')
  return { current: data.current }
}

async function handle(request, env) {
  const origin = allowedOrigin(request, env)
  if (!origin) return response({ error: 'This website origin is not allowed to use the JARVIS backend.' }, 403)
  if (request.method === 'OPTIONS') return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  })
  const url = new URL(request.url)
  try {
    let data
    if (request.method === 'GET' && url.pathname === '/api/health') {
      data = {
        aiConfigured: Boolean(env.OPENAI_API_KEY),
        mapsConfigured: Boolean(env.GOOGLE_MAPS_API_KEY),
        speechConfigured: Boolean(env.OPENAI_API_KEY),
        researchConfigured: Boolean(env.OPENAI_API_KEY),
      }
    } else if (request.method === 'GET' && url.pathname === '/api/weather') {
      data = await currentWeather(url)
    } else if (request.method !== 'POST') {
      return response({ error: 'Method not allowed.' }, 405, origin)
    } else if (url.pathname === '/api/chat') {
      data = await chat(request, env)
    } else if (url.pathname === '/api/research') {
      data = await research(request, env)
    } else if (url.pathname === '/api/speech') {
      return await speech(request, env, origin)
    } else if (url.pathname === '/api/vision') {
      data = await vision(request, env)
    } else if (url.pathname === '/api/transcribe') {
      data = await transcribe(request, env)
    } else if (url.pathname === '/api/places') {
      data = await places(request, env)
    } else if (url.pathname === '/api/directions') {
      data = await directions(request, env)
    } else {
      return response({ error: 'Endpoint not found.' }, 404, origin)
    }
    return response(data, 200, origin)
  } catch (error) {
    return response({ error: error.message || 'Backend request failed.' }, 400, origin)
  }
}

export default {
  fetch(request, env) {
    return handle(request, env)
  },
}

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const ALLOWED_LANGUAGES = new Set(["en", "de", "hi"]);

function json(data, status, origin) {
  return new Response(status === 204 ? null : JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env) {
    const requestOrigin = request.headers.get("Origin");
    const allowedOrigin = env.ALLOWED_ORIGIN;
    if (!allowedOrigin || requestOrigin !== allowedOrigin) {
      return new Response("Origin not allowed.", { status: 403 });
    }
    if (request.method === "OPTIONS") return json({}, 204, allowedOrigin);
    if (request.method !== "POST") return json({ error: "Use POST for speech checks." }, 405, allowedOrigin);
    if (!env.GROQ_API_KEY || !env.RATE_LIMITER?.limit) {
      return json({ error: "Speech checking is not configured." }, 503, allowedOrigin);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    const rateLimit = await env.RATE_LIMITER.limit({ key: clientIp });
    if (!rateLimit.success) return json({ error: "Please wait before trying another recording." }, 429, allowedOrigin);
    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > MAX_AUDIO_BYTES) return json({ error: "Recording is too large." }, 413, allowedOrigin);

    let form;
    try {
      form = await request.formData();
    } catch {
      return json({ error: "Send an audio recording as multipart form data." }, 400, allowedOrigin);
    }
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return json({ error: "Provide a non-empty recording under 5 MB." }, 400, allowedOrigin);
    }
    const language = String(form.get("language") || "en").toLowerCase();
    if (!ALLOWED_LANGUAGES.has(language)) return json({ error: "Unsupported recognition language." }, 400, allowedOrigin);

    const upstreamForm = new FormData();
    upstreamForm.set("file", audio, "pronunciation.webm");
    upstreamForm.set("model", "whisper-large-v3-turbo");
    upstreamForm.set("language", language);
    const upstream = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` },
      body: upstreamForm,
    });
    if (!upstream.ok) {
      return json({ error: "The transcription service could not process this recording." }, 502, allowedOrigin);
    }
    const result = await upstream.json();
    if (typeof result.text !== "string" || !result.text.trim()) {
      return json({ error: "No speech was detected. Please try again." }, 422, allowedOrigin);
    }
    return json({ text: result.text }, 200, allowedOrigin);
  },
};

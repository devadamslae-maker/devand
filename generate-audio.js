#!/usr/bin/env node
const fs = require("node:fs/promises");
const path = require("node:path");
const Groq = require("groq-sdk");

const MAX_CHARS = 200;
const MODEL = "canopylabs/orpheus-v1-english";

function splitIntoChunks(text, limit = MAX_CHARS) {
  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > limit) {
    let splitAt = remaining.lastIndexOf(" ", limit);
    if (splitAt < 1) splitAt = limit;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function synthesize(groq, text, attempt = 0) {
  try {
    const response = await groq.audio.speech.create({
      model: MODEL,
      voice: "autumn",
      input: text,
      response_format: "wav",
    });
    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    const status = error.status || error.statusCode;
    if (status === 429 && attempt < 5) {
      const retryAfter = Number(error.headers?.get?.("retry-after")) || 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter, 60) * 1000));
      return synthesize(groq, text, attempt + 1);
    }
    throw error;
  }
}

async function main() {
  if (!process.env.GROQ_API_KEY) throw new Error("Set GROQ_API_KEY in your environment before generating audio.");
  const input = process.argv[2] || "lessons-en-de.json";
  const output = process.argv[3] || input.replace(/\.json$/i, "-with-audio.json");
  const source = JSON.parse(await fs.readFile(input, "utf8"));
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

  for (const lesson of source) {
    for (const kind of ["word", "sentence"]) {
      const track = lesson.audio?.[kind];
      if (!track?.segments) continue;
      for (const [segmentIndex, segment] of track.segments.entries()) {
        if (!segment.lang?.toLowerCase().startsWith("en")) continue;
        const chunks = splitIntoChunks(segment.text);
        const files = [];
        for (const [chunkIndex, chunk] of chunks.entries()) {
          const filename = `audio/${input.match(/lessons-(en-de|de-en|en-hi|hi-en)/)?.[1] || "en-de"}/day-${String(lesson.day).padStart(3, "0")}-${kind}-segment-${segmentIndex + 1}-${chunkIndex + 1}.wav`;
          await fs.mkdir(path.dirname(filename), { recursive: true });
          try {
            await fs.stat(filename);
            files.push(filename);
            continue;
          } catch (error) {
            if (error.code !== "ENOENT") throw error;
          }
          const audio = await synthesize(groq, chunk);
          await fs.writeFile(filename, audio);
          files.push(filename);
        }
        segment.files = files;
        if (files.length === 1) segment.file = files[0];
      }
    }
  }
  await fs.writeFile(output, `${JSON.stringify(source, null, 2)}\n`);
  console.log(`Updated ${output} with generated English audio segment paths.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});

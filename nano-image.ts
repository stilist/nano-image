import {
  type ApiError,
  type GenerateContentResponse,
  GoogleGenAI,
} from "@google/genai";
import { writeSync } from "node:fs";
import { dirname } from "node:path";
import { env, exit, stderr } from "node:process";
import { fileURLToPath } from "node:url";
import { err, info } from "./src/format-text.ts";
import { persistData } from "./src/persistence.ts";
import { prepareRequest } from "./src/request.ts";
import {
  processChunk,
  reportAPIRequestError,
  reportStreamingResponseError,
} from "./src/response.ts";
import {
  type AspectRatio,
  aspectRatios,
  type ImageResolution,
  imageResolutions,
  type Model,
  models,
} from "./src/constants.ts";
import { explainTokenUsage } from "./src/tokens.ts";

// `GEMINI_API_KEY=XXX deno --allow-env --allow-net --allow-read --allow-write nano-image.ts`
// Get a key: https://aistudio.google.com/api-keys

const MODEL_ID = (env.MODEL_ID as Model) || "gemini-2.5-flash-image";
if (!models.includes(MODEL_ID)) {
  console.error(err(`'${MODEL_ID}' is not a recognized model identifier`));
  exit(1);
}

const IMAGE_RESOLUTION = (env.IMAGE_RESOLUTION as ImageResolution) || "1K";
if (!imageResolutions.includes(IMAGE_RESOLUTION)) {
  console.error(err(`'${IMAGE_RESOLUTION}' is not a supported resolution`));
  exit(1);
}

const ASPECT_RATIO = (env.ASPECT_RATIO as AspectRatio) || "3:2";
if (!aspectRatios.includes(ASPECT_RATIO)) {
  console.error(err(`'${ASPECT_RATIO}' is not a supported aspect ratio`));
  exit(1);
}

const ai = new GoogleGenAI({});

const timestamp = () =>
  new Date().toLocaleTimeString(undefined, {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    second: "2-digit",
  });

async function main() {
  console.debug(info(`${timestamp()} Preparing request for ${MODEL_ID}...`));
  const { rawSystemPrompt, rawUserPrompt, request } = await prepareRequest({
    aspectRatio: ASPECT_RATIO,
    modelId: MODEL_ID,
    imageResolution: IMAGE_RESOLUTION,
  });

  console.debug(info(`${timestamp()} Submitting request...`));
  const response = await ai.models
    .generateContentStream(request)
    .catch((error: ApiError) => {
      reportAPIRequestError(error);
      exit(1);
    });

  console.debug(info(`${timestamp()} Processing response...`));
  /** Text aggregated from all previous chunks. */
  const finalizedText: string[] = [];
  const responseChunks: GenerateContentResponse[] = [];
  const images = [];
  try {
    for await (const chunk of response) {
      responseChunks.push(chunk);

      const [text, imageParts] = processChunk(chunk);

      // Using `writeSync` and writing to STDERR instead of STDOUT can
      // sometimes make the script stream text as it arrives, but it's not super
      // reliable.
      if (text) {
        if (finalizedText.length === 0) writeSync(stderr.fd, "> ");
        finalizedText.push(text);
        const withNewlines = text.replaceAll(/(\n|\\n)/g, "\n>\n> ");
        writeSync(stderr.fd, withNewlines);
      }
      if (imageParts.length > 0) images.push(...imageParts);
    }
  } catch (e) {
    reportStreamingResponseError((e as ApiError).message);
    exit(1);
  }

  // Force text buffer to flush. Automatically adds a newline, which is why
  // the main loop doesn't use it.
  if (finalizedText.length > 0) console.error();

  const usageMetadata = responseChunks.at(-1)!.usageMetadata ?? {};
  console.debug(info(`${timestamp()} Response complete`));
  const tokenUsage = explainTokenUsage(
    usageMetadata,
    MODEL_ID,
    IMAGE_RESOLUTION,
  );
  console.debug(info(`${timestamp()} ${tokenUsage}`));

  if (images.length === 0) {
    console.debug(
      info(`${timestamp()} No image data in the response; nothing to persist`),
    );
    exit(1);
  }

  persistData({
    baseDirectory: dirname(fileURLToPath(import.meta.url)),
    images,
    metadata: {
      // Safety: the API rejects the request if the environment variable isn't
      // set
      apiKey: env.GEMINI_API_KEY!,
      model: MODEL_ID,
      rawSystemPrompt,
      rawUserPrompt,
      request,
      response: responseChunks,
      responseText: finalizedText.join(""),
    },
  });
}

main();

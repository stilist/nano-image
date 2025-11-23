import {
  createModelContent,
  createUserContent,
  HarmBlockThreshold,
  HarmCategory,
  Modality,
  SafetySetting,
  type GenerateContentParameters,
} from "@google/genai";
import { env } from "node:process";
import { preparePrompt } from "./prompt.ts";
import { AspectRatio, ImageResolution, Model } from "./constants.ts";

const [, systemInstruction] = await preparePrompt("instruction");
const config: GenerateContentParameters["config"] = {
  imageConfig: {},
  responseModalities: [Modality.IMAGE, Modality.TEXT],
  systemInstruction,
} as const;

const safetyCategories = [
  HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
  HarmCategory.HARM_CATEGORY_HARASSMENT,
  HarmCategory.HARM_CATEGORY_HATE_SPEECH,
  HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
] as const;
const safetySettings: SafetySetting[] =
  env.DISABLE_SAFETY === "true"
    ? safetyCategories.map((category) => ({
        category,
        threshold: HarmBlockThreshold.OFF,
      }))
    : [];

export async function prepareRequest({
  aspectRatio,
  imageResolution,
  modelId,
}: {
  aspectRatio?: AspectRatio;
  imageResolution?: ImageResolution;
  modelId: Model;
}) {
  const [rawSystemPrompt, systemPrompt] = await preparePrompt("system");
  const [rawUserPrompt, userPrompt] = await preparePrompt("user");

  const request = {
    config: {
      ...config,
      safetySettings,
    },
    model: modelId,
    contents: [
      createModelContent([systemPrompt]),
      createUserContent([userPrompt]),
    ],
  } as const satisfies GenerateContentParameters;

  if (modelId === "gemini-3-pro-image-preview") {
    // Safety: `config` ensures `imageConfig` is defined as an object
    if (aspectRatio) request.config.imageConfig!.aspectRatio = aspectRatio;
    if (imageResolution)
      request.config.imageConfig!.imageSize = imageResolution;

    request.contents.forEach(({ parts }) => {
      if (!parts) return;
      parts.forEach((part) => {
        // Strictly required, but not actually used in a single-turn conversation
        part.thoughtSignature = "context_engineering_is_the_way_to_go";
      });
    });
  }

  return {
    rawSystemPrompt,
    rawUserPrompt,
    request,
  };
}

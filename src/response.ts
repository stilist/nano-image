import {
  type ApiError,
  FinishReason,
  type GenerateContentResponse,
} from "@google/genai";
import { err, quote } from "./format-text.ts";

type NestedError = Readonly<{
  error: { code: number; message: string; status: string };
}>;

/**
 * `serialized` is a string like
 *
 *     got status: UNAVAILABLE. {"error":{"code":503,"message":"The model is overloaded. Please try again later.","status":"UNAVAILABLE"}}
 */
export function reportStreamingResponseError(serialized: string) {
  const raw = serialized.match(/\{.+\}/);
  if (!raw) return serialized;

  // XXX
  if (!raw[1]) {
    console.log('mystery meat');
    console.log({ serialized, raw });
  }

  const { error: errorBody }: NestedError = JSON.parse(raw[1]);
  console.error(err("API Error (response):", errorBody.status));
  console.error(errorBody.message);
}

export function parseSerializedAPIError(serialized: string) {
  const { error: errorBody }: NestedError = JSON.parse(serialized);
  return errorBody;
}

/**
 * `serialized` is a string like
 *
 *     {"error":{"message":"{\n  \"error\": {\n    \"code\": 500,\n    \"message\": \"An internal error has occurred. Please retry or report in https://developers.generativeai.google/guide/troubleshooting\",\n    \"status\": \"INTERNAL\"\n  }\n}\n","code":500,"status":"Internal Server Error"}}
 */
export function reportAPIRequestError(serialized: ApiError) {
  const outerBody = parseSerializedAPIError(serialized.message);
  console.error(err("API Error (request):", outerBody.status));

  const innerBody = parseSerializedAPIError(outerBody.message);
  console.error(quote(innerBody.message));
}

export type Image = Readonly<{
  data: string;
  mediaType?: string;
  name?: string;
}>;

function extractDataFromChunk(
  chunk: GenerateContentResponse,
): [string | undefined, Image[]] {
  const parts = chunk.candidates?.[0]?.content?.parts || [];
  if (parts.length === 0) return [undefined, []];

  const images: Image[] = [];

  let text = "";

  for (const part of parts) {
    if (typeof part.text === "string") text += part.text;
    if (typeof part.inlineData?.data === "string") {
      const { data, displayName: name, mimeType: mediaType } = part.inlineData;

      images.push({
        data,
        name,
        mediaType,
      });
    }
  }

  return [text, images];
}

export function processChunk(
  chunk: GenerateContentResponse,
): [string | undefined, Image[]] {
  if (chunk.promptFeedback)
    console.error(err("Prompt rejected:", chunk.promptFeedback.blockReason));

  const finalChunk = chunk.candidates?.find(
    ({ finishReason }) => !!finishReason,
  );
  if (
    finalChunk?.finishReason &&
    finalChunk.finishReason !== FinishReason.STOP
  ) {
    console.error();
    console.error(err("Generation failed:", finalChunk.finishReason));
    if (finalChunk.finishMessage && finalChunk.finishMessage !== "")
      console.log(quote(finalChunk.finishMessage));
  }

  // `chunk` (`GenerateContentResponse`) has `data` and `text` getters, which
  // each automatically log a warning if the chunk has both modes of response
  // data. Iterating over `chunk` directly skips that problem.
  return extractDataFromChunk(chunk);
}

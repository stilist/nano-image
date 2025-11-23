/** @see https://ai.google.dev/gemini-api/docs/image-generation?batch=file#aspect_ratios */
export const aspectRatios = [
  "1:1",
  "2:3",
  "3:2",
  "3:4",
  "4:3",
  "4:5",
  "5:4",
  "9:16",
  "16:9",
  "21:9",
] as const;
/** @see https://ai.google.dev/gemini-api/docs/image-generation?batch=file#aspect_ratios */
export type AspectRatio = (typeof aspectRatios)[number];

/** @see https://ai.google.dev/gemini-api/docs/models */
export const models = [
  "gemini-2.5-flash-image",
  "gemini-3-pro-image-preview",
] as const;
/** @see https://ai.google.dev/gemini-api/docs/models */
export type Model = (typeof models)[number];

/** @see https://ai.google.dev/gemini-api/docs/image-generation?batch=file#generate-4k-images */
export const imageResolutions = ["1K", "2K", "4K"] as const;
/** @see https://ai.google.dev/gemini-api/docs/image-generation?batch=file#generate-4k-images */
export type ImageResolution = (typeof imageResolutions)[number];

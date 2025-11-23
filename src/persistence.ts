import {
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import mime from "mime";
import { Buffer } from "node:buffer";
import { mkdir, writeFile } from "node:fs/promises";
import { join as joinPath } from "node:path";
import { code, h2, info, pre } from "./format-text.ts";
import { type Image } from "./response.ts";

type MetadataInputs = Readonly<{
  apiKey: string;
  model: string;
  rawSystemPrompt: string;
  rawUserPrompt: string;
  request: GenerateContentParameters;
  response: GenerateContentResponse[];
  responseText: string;
}>;

type PersistenceOptions = Readonly<{
  outputDirectory: string;
  timestamp: string;
}>;

function persistImages(
  images: Image[],
  { outputDirectory, timestamp }: PersistenceOptions,
) {
  const promises = images.map(async (image, index) => {
    const extension = mime.getExtension(image.mediaType ?? "") ?? "png";
    const basename =
      images.length > 1 ? `${timestamp} #${index + 1}` : timestamp;
    const path = joinPath(outputDirectory, `${basename}.${extension}`);

    console.debug(info(`Saving image ${basename}...`));

    const buffer = Buffer.from(image.data, "base64");
    await writeFile(path, buffer);
  });
  return Promise.all(promises)
}

const prepareMetadata = ({
  apiKey,
  model,
  request,
  rawSystemPrompt,
  rawUserPrompt,
  response,
  responseText,
}: MetadataInputs): string =>
  [
    ["Model", code(model)],
    ["API key", code(apiKey)],
    ["Raw system prompt", pre(rawSystemPrompt)],
    ["Raw user prompt", pre(rawUserPrompt)],
    ["Response text", pre(responseText.replaceAll("`", "\\`"))],
    ["Request body", pre(JSON.stringify(request, null, 2))],
    ["Response body", pre(JSON.stringify(response, null, 2))],
  ]
    .map(([title, content]) => `${h2(title)}\n\n${content}`)
    .join("\n\n");

async function persistMetadata(
  metadata: MetadataInputs,
  { outputDirectory, timestamp }: PersistenceOptions,
) {
  const serialized = prepareMetadata(metadata);
  await writeFile(
    joinPath(outputDirectory, `${timestamp} metadata.markdown`),
    serialized,
  );
}

export const persistData = async ({
  baseDirectory,
  images,
  metadata,
}: {
  baseDirectory: string;
  images: Image[];
  metadata: MetadataInputs;
}) => {
  // `replace` drops fractional second
  const timestamp = new Date().toISOString().replace(/\.\d+/, "");

  const outputDirectory = joinPath(baseDirectory, "generated");
  await mkdir(outputDirectory, { recursive: true });

  const options: PersistenceOptions = { outputDirectory, timestamp } as const;
  await persistImages(images, options);
  await persistMetadata(metadata, options);
};

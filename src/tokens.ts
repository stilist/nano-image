import {
  type GenerateContentResponseUsageMetadata,
  MediaModality,
  type ModalityTokenCount,
} from "@google/genai";
import { type ImageResolution, type Model } from "./constants.ts";

type Costs = Readonly<
  Record<
    Model,
    {
      textInput: number;
      imageInput: number;
      textOutput: number;
      imageOutput1K: number;
      imageOutput2K: number;
      imageOutput4K: number;
    }
  >
>;
const costs: Costs = {
  // @see https://ai.google.dev/gemini-api/docs/pricing#gemini-2.5-flash-image
  "gemini-2.5-flash-image": {
    textInput: 0.3,
    imageInput: 0.3,
    textOutput: 2.5,
    imageOutput1K: 0.039,
    /** Not actually supported */
    imageOutput2K: 0,
    /** Not actually supported */
    imageOutput4K: 0,
  },
  // @see https://ai.google.dev/gemini-api/docs/pricing#gemini-3-pro-image-preview
  "gemini-3-pro-image-preview": {
    textInput: 2.0,
    imageInput: 0.0011,
    textOutput: 12.0,
    imageOutput1K: 0.134,
    imageOutput2K: 0.134,
    imageOutput4K: 0.24,
  },
} as const;

const currencyFormatter = new Intl.NumberFormat(undefined, {
  currency: "USD",
  minimumFractionDigits: 4,
  style: "currency",
});

const numberFormatter = new Intl.NumberFormat();

function calculateCost(
  details: ModalityTokenCount[] | undefined,
  targetModality: MediaModality,
  unitCost: number,
  description: string,
): [string, number, number] {
  const count =
    details?.find(({ modality }) => modality === targetModality)?.tokenCount ??
    0;
  if (count <= 0) return [description, 0, 0];

  return [description, count, (count * unitCost) / 1_000_000];
}

export function explainTokenUsage(
  usageMetadata: GenerateContentResponseUsageMetadata,
  model: Model,
  resolution: ImageResolution = "1K",
): string {
  const {
    candidatesTokensDetails: response,
    promptTokensDetails: prompt,
    thoughtsTokenCount: thoughtCount = 0,
    totalTokenCount: totalCount,
  } = usageMetadata;
  const costData = costs[model];

  const parts: [string, number, number][] = [
    calculateCost(prompt, MediaModality.TEXT, costData.textInput, "text in"),
    calculateCost(prompt, MediaModality.IMAGE, costData.imageInput, "image in"),
    calculateCost(
      response,
      MediaModality.TEXT,
      costData.textOutput,
      "text out",
    ),
    calculateCost(
      response,
      MediaModality.IMAGE,
      costData[`imageOutput${resolution}`],
      "image out",
    ),
    [
      "thought out",
      thoughtCount,
      (thoughtCount * costData.textOutput) / 1_000_000,
    ],
  ];

  const totalCost = parts.reduce((sum, [, , cost]) => sum + cost, 0);
  let out = `Used ${numberFormatter.format(totalCount ?? 0)} tokens (${currencyFormatter.format(totalCost)}): `;

  const partsText = parts
    .filter(([, count]) => count > 0)
    .map(
      ([type, count, cost]) =>
        `${numberFormatter.format(count)} ${type} (${currencyFormatter.format(cost)})`,
    );
  out += new Intl.ListFormat(undefined).format(partsText);

  return out;
}

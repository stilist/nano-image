import { random, sample } from "lodash";
import { readFile } from "node:fs/promises";
import { dirname, join as joinPath } from "node:path";
import { fileURLToPath } from "node:url";

type SimpleDataset = string[];
type NestedDataset = Record<string, SimpleDataset>;
type Dataset = SimpleDataset | NestedDataset
const datasetCache: Record<string, Dataset> = {};

const __dirname = dirname(fileURLToPath(import.meta.url)).replace("/src", "");

function randomN(start: string, end: string): string {
  return random(parseInt(start, 10), parseInt(end, 10)).toString();
}

const randomOf = (...candidates: string[]): string => sample(candidates)!;

const removeQuotes = (text: string): string => text.replaceAll(/"/g, "");

function isKeyOf<T extends object>(obj: T, key: PropertyKey): key is keyof T {
  return key in obj;
}

function randomFromDataset(dataset: Dataset, key: string = ""): string {
  if (Array.isArray(dataset)) return sample(dataset)!

  const groupingKey = key !== "" ? key : sample(Object.keys(dataset))!;
  const candidates = isKeyOf(dataset, groupingKey)
    ? dataset[groupingKey]
    : Object.values(dataset).flat();
  return sample(candidates)!;
}

async function loadDataset(name: string): Promise<Dataset> {
  if (datasetCache[name])
    return new Promise((resolve, _reject) => resolve(datasetCache[name]));

  const { default: dataset } = await import(
    `../prompts/datasets/${name}.json`,
    {
      with: { type: "json" },
    }
  );
  datasetCache[name] = dataset;

  return new Promise((resolve, _reject) => resolve(dataset));
}

async function randomizer(
  _matchText: string,
  type: string,
  content: string,
): Promise<string> {
  switch (type) {
    case "FromDataset": {
      const matchArray = content.match(/"(.+?)"(?:, "(.+?)")?/);
      if (!matchArray)
        throw new RangeError(`@random${type} requires a dataset name`);

      const dataset = await loadDataset(matchArray[1])
      const value = randomFromDataset(dataset, matchArray[2]);
      return new Promise((resolve, _reject) => resolve(value));
    }
    // Common datasets get dedicated directive names for convenience;
    // intentional fallthrough
    case "Color":
    case "Emotion":
    case "Ethnicity":
    case "Nationality": {
      const dataset = await loadDataset(type.toLowerCase())
      const value = randomFromDataset(dataset, removeQuotes(content));
      return new Promise((resolve, _reject) => resolve(value));
    }
    case "N": {
      const [start, end] = Array.from(content.matchAll(/\d+/g), (m) => m[0]);
      return new Promise((resolve, _reject) => resolve(randomN(start, end)));
    }
    case "Of": {
      const candidates = Array.from(content.matchAll(/"(.*?)"/g), (m) => m[1]);
      return new Promise((resolve, _reject) =>
        resolve(randomOf(...candidates)),
      );
    }

    default:
      throw new RangeError(`'${type}' is not a supported randomizer`);
  }
}

type PromptType = "instruction" | "system" | "user";
const resolvePromptType = (type: PromptType) => {
  switch (type) {
    case "instruction":
      return "system instruction";
    case "system":
      return "system prompt";
    case "user":
      return "prompt";
    default:
      throw new TypeError("Invalid prompt type");
  }
};

/**
 * Performs an asynchronous replacement on a string.
 * * @param str The source string.
 * @param regex The regular expression (must have the 'g' flag).
 * @param asyncFn A function that returns a Promise resolving to the replacement string.
 */
async function replaceAsync(
  str: string,
  regex: RegExp,
  asyncFn: (match: RegExpMatchArray) => Promise<string>,
): Promise<string> {
  const matches = Array.from(str.matchAll(regex));

  // 1. Resolve all replacements in parallel
  const replacements = await Promise.all(
    matches.map((match) => asyncFn(match)),
  );

  // 2. Reconstruct the string
  let cursor = 0;
  let output = "";

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const replacement = replacements[i];

    // Append text between the last match and this one
    output += str.slice(cursor, match.index);

    // Append the resolved replacement
    output += replacement;

    // Advance cursor
    if (match.index !== undefined) {
      cursor = match.index + match[0].length;
    }
  }

  // Append remaining text
  output += str.slice(cursor);

  return output;
}

async function transclude(_matchText: string, name: string): Promise<string> {
  const parts = name.split("/");
  const filename = `${parts.at(-1)!}.markdown`;
  const assembledPath =
    parts.length === 1 ? [filename] : [parts.slice(0, -1), filename].flat();

  const path = joinPath(__dirname, "prompts", ...assembledPath);
  return await readFile(path, "utf-8");
}

export async function preparePrompt(
  type: PromptType,
): Promise<[string, string]> {
  const resolvedPath = joinPath(
    __dirname,
    `${resolvePromptType(type)}.markdown`,
  );
  const rawText = await readFile(resolvedPath, "utf-8");
  const trimmedText = rawText.trim();
  // Transcludes apply before randomizers, allowing randomizers to be used
  // within transcludes.
  const withImports = await replaceAsync(
    trimmedText,
    /^@import (.+)$/gm,
    (match) => transclude(match[0], match[1]),
  );

  const resolvedText = await replaceAsync(
    withImports,
    /@random(\w+)\{(.*?)\}/g,
    (match) => randomizer(match[0], match[1], match[2]),
  );

  return new Promise((resolve, _reject) => resolve([rawText, resolvedText]));
}

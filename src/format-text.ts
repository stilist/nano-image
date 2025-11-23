import { gray, red } from "yoctocolors";

export const info = gray;
export const quote = (text: string) => `> ${gray(text)}`;
export const err = (error: string, details: string = "") => `${red(error)} ${details}`;
export const h2 = (text: string) => `## ${text}`;
export const code = (text: string) => `\`${text}\``;
export const pre = (text: string, tag: string = "") => {
  if (text.trim() === "") return "No text provided.";

  return `\`\`\`${tag}
${text.trim()}
\`\`\``;
};

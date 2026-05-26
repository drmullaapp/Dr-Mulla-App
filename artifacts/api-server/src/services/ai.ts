/**
 * AI Provider Abstraction Layer
 *
 * All AI calls in this application go through this module.
 * To switch providers, change AI_PROVIDER and AI_MODEL env vars.
 * Never call provider SDKs directly from routes or other services.
 *
 * Active by default: groq (groq-sdk is installed)
 * To activate openai:    pnpm --filter @workspace/api-server add openai
 * To activate anthropic: pnpm --filter @workspace/api-server add @anthropic-ai/sdk
 */

import { config } from "../config";

export type AIMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

export type AIResponse = {
  content: string;
  provider: string;
  model: string;
};

export type AICompletionOptions = {
  maxTokens?: number;
  systemPrompt?: string;
};

async function runGroq(
  messages: AIMessage[],
  model: string,
  maxTokens: number
): Promise<string> {
  const { default: Groq } = await import("groq-sdk");
  const apiKey = config.ai.groqApiKey;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");

  const client = new Groq({ apiKey });
  const completion = await client.chat.completions.create({
    model,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    max_tokens: maxTokens,
  });
  return completion.choices[0]?.message?.content ?? "";
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function runOpenAI(
  messages: AIMessage[],
  model: string,
  maxTokens: number
): Promise<string> {
  // @ts-expect-error — install openai package to activate: pnpm --filter @workspace/api-server add openai
  const { default: OpenAI } = await import("openai");
  const apiKey = config.ai.openaiApiKey;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");

  const client = new OpenAI({ apiKey });
  const completion = await client.chat.completions.create({
    model,
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    max_tokens: maxTokens,
  });
  return completion.choices[0]?.message?.content ?? "";
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function runAnthropic(
  messages: AIMessage[],
  model: string,
  maxTokens: number
): Promise<string> {
  // @ts-expect-error — install @anthropic-ai/sdk to activate: pnpm --filter @workspace/api-server add @anthropic-ai/sdk
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const apiKey = config.ai.anthropicApiKey;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");

  const client = new Anthropic({ apiKey });
  const systemMsg = messages.find((m) => m.role === "system")?.content;
  const userMessages = messages.filter((m) => m.role !== "system");

  const response = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system: systemMsg,
    messages: userMessages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });
  const block = response.content[0];
  return block?.type === "text" ? block.text : "";
}

/**
 * Primary AI entry point. All routes must call this — never call
 * provider SDKs directly.
 */
export async function generateResponse(
  messages: AIMessage[],
  options: AICompletionOptions = {}
): Promise<AIResponse> {
  const provider = config.ai.provider;
  const model = config.ai.model;
  const maxTokens = options.maxTokens ?? 1024;

  const fullMessages: AIMessage[] = options.systemPrompt
    ? [{ role: "system", content: options.systemPrompt }, ...messages]
    : messages;

  let content: string;

  switch (provider) {
    case "openai":
      content = await runOpenAI(fullMessages, model, maxTokens);
      break;
    case "anthropic":
      content = await runAnthropic(fullMessages, model, maxTokens);
      break;
    case "groq":
    default:
      content = await runGroq(fullMessages, model, maxTokens);
      break;
  }

  return { content, provider, model };
}

/**
 * Convenience wrapper for single-turn prompts.
 */
export async function sendToAI(
  prompt: string,
  options: AICompletionOptions = {}
): Promise<AIResponse> {
  return generateResponse([{ role: "user", content: prompt }], options);
}

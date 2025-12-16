import { aidenFetch as fetch } from "@/app/utils/fetch";
import { ModelOption, ProviderOption, CustomModelOption } from "../typing";
import { fetch as tauriFetch } from "@tauri-apps/api/http";

export const getModelList = async (): Promise<ModelOption[]> => {
  const { data, status } = await fetch("/api/v1/models", {
    method: "GET",
    body: {
      type: "Json",
      payload: {},
    },
  });
  if (status === 200) {
    return (data as ModelOption[]) ?? [];
  }
  return [];
};

export const getProviderList = async (): Promise<ProviderOption[]> => {
  const { data, status } = await fetch("/api/v1/providers", {
    method: "GET",
    body: {
      type: "Json",
      payload: {},
    },
  });
  if (status === 200) {
    return (data as ProviderOption[]) ?? [];
  }
  return [];
};

// Gonka API 响应类型定义
interface GonkaParticipant {
  index: string;
  validator_key: string;
  weight: number;
  inference_url: string;
  models: string[];
  seed?: any;
  ml_nodes?: any[];
}

// Gonka 模型缓存
interface GonkaModelCache {
  models: CustomModelOption[];
  timestamp: number;
}

let gonkaModelCache: GonkaModelCache | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存

// 默认 Gonka 模型（作为后备）
const DEFAULT_GONKA_MODELS: CustomModelOption[] = [
  {
    value: "Qwen/Qwen3-235B-A22B-Instruct-2507-FP8",
    label: "Qwen3-235B-A22B-Instruct-2507-FP8",
  },
];

/**
 * 获取 Gonka 模型列表
 * @param forceRefresh 是否强制刷新缓存
 * @returns CustomModelOption[] 模型列表
 */
export const getGonkaModels = async (
  forceRefresh: boolean = false,
): Promise<CustomModelOption[]> => {
  if (
    !forceRefresh &&
    gonkaModelCache &&
    Date.now() - gonkaModelCache.timestamp < CACHE_DURATION
  ) {
    console.log("[Gonka] Using cached models");
    return gonkaModelCache.models;
  }

  try {
    console.log("[Gonka] Fetching models from API");
    const response = await tauriFetch(
      "http://node2.gonka.ai:8000/v1/epochs/current/participants",
      {
        method: "GET",
      },
    );

    const { data, status } = response;

    if (status === 200 && data) {
      let participants: GonkaParticipant[] = [];

      // data.active_participants.participants
      if (typeof data === "object" && data !== null) {
        const apiData = data as any;

        if (
          apiData.active_participants?.participants &&
          Array.isArray(apiData.active_participants.participants)
        ) {
          participants = apiData.active_participants.participants;
        } else if (Array.isArray(apiData.participants)) {
          participants = apiData.participants;
        } else if (Array.isArray(apiData)) {
          participants = apiData;
        } else {
          console.warn(
            "[Gonka] Unexpected data structure, expected active_participants.participants",
          );
          return DEFAULT_GONKA_MODELS;
        }
      }

      if (participants.length === 0) {
        console.warn("[Gonka] No participants found in response");
        return DEFAULT_GONKA_MODELS;
      }

      console.log(`[Gonka] Found ${participants.length} participants`);

      // 合并去重
      const allModels: string[] = [];
      participants.forEach((participant) => {
        if (participant.models && Array.isArray(participant.models)) {
          allModels.push(...participant.models);
        }
      });

      const uniqueModels = [...new Set(allModels)];
      const modelOptions = uniqueModels.map((model) => ({
        value: model,
        label: model,
      }));

      if (modelOptions.length > 0) {
        // 更新缓存
        gonkaModelCache = {
          models: modelOptions,
          timestamp: Date.now(),
        };
        console.log(
          `[Gonka] Fetched ${modelOptions.length} models:`,
          modelOptions,
        );
        return modelOptions;
      }
    }

    console.warn(
      `[Gonka] Failed to fetch models, status: ${status}, using default`,
    );
    return DEFAULT_GONKA_MODELS;
  } catch (error) {
    console.error("[Gonka] Error fetching models:", error);
    // 如果有缓存，即使过期也返回（降级策略）
    if (gonkaModelCache) {
      console.log("[Gonka] Using expired cache as fallback");
      return gonkaModelCache.models;
    }
    return DEFAULT_GONKA_MODELS;
  }
};

/**
 * 清除 Gonka 模型缓存
 */
export const clearGonkaModelCache = (): void => {
  gonkaModelCache = null;
  console.log("[Gonka] Cache cleared");
};

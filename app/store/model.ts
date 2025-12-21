import { createPersistStore } from "../utils/store";
import { StoreKey } from "../constant";
import {
  ProviderOption,
  CustomModelOption,
  GeminiModelOptions,
  OpenAIModelOptions,
  AnthropicModelOptions,
} from "../typing";
import { fetch } from "@tauri-apps/api/http";
import { toast } from "@/app/utils/toast";

const DEFAULT_MODEL_STATE = {
  formattedModelList: {} as Record<string, CustomModelOption[]>,
  isLoading: false,
};

function filterGeminiModels(models: GeminiModelOptions[]) {
  return models.filter(
    (item) =>
      !item.name.includes("gemma") &&
      item.supportedGenerationMethods!.includes("generateContent"),
  );
}

function formatProviderModels(
  providerInfo: ProviderOption,
  modelsData: any[],
): CustomModelOption[] {
  const { provider } = providerInfo || {};
  if (provider === "openai") {
    return modelsData.map((model: OpenAIModelOptions) => ({
      value: model.id,
      label: model.id,
    }));
  }

  if (provider === "anthropic") {
    return modelsData.map((model: AnthropicModelOptions) => ({
      value: model.id,
      label: model.display_name,
    }));
  }

  if (provider === "gemini") {
    const filteredModels = filterGeminiModels(modelsData);
    return filteredModels.map((model: GeminiModelOptions) => ({
      value: model.name,
      label: model.displayName,
    }));
  }

  return [];
}

function formatProviderToken(
  providerInfo: ProviderOption,
  apiKey: string,
): string {
  const { provider } = providerInfo || {};
  if (provider === "openai") {
    return `Bearer ${apiKey}`;
  }

  if (provider === "anthropic") {
    return apiKey;
  }
  return apiKey;
}

export const useModelStore = createPersistStore(
  DEFAULT_MODEL_STATE,
  (set, _get) => {
    const methods = {
      getModels: async (
        provider: string,
        apiKey: string,
        providerList: ProviderOption[],
      ) => {
        if (!apiKey) {
          return;
        }

        const providerInfo = providerList.find((p) => p.provider === provider);

        if (!providerInfo) {
          return;
        }

        const { default_endpoint, models_path, headers = {} } = providerInfo;
        const requestUrl = `${default_endpoint}${models_path}`;
        const replacedHeaders = Object.fromEntries(
          Object.entries(headers).map(([key, value]) => [
            key,
            // @ts-ignore
            value.includes("api-key")
              ? formatProviderToken(providerInfo, apiKey)
              : value,
          ]),
        );

        set({
          isLoading: true,
        });

        try {
          const modelsReturn = await fetch(requestUrl, {
            method: "GET",
            headers: replacedHeaders,
          });

          const { data, status } = modelsReturn;
          if (status === 200) {
            const models = formatProviderModels(
              providerInfo,
              // @ts-ignore
              data.data || data.models || [],
            );
            const currentState = _get();
            set({
              formattedModelList: {
                ...currentState.formattedModelList,
                [provider]: models,
              },
              isLoading: false,
            });
            return models;
          } else {
            set({ isLoading: false });
            toast.error("Failed to get models, status code is " + status);
            return [];
          }
        } catch (error) {
          const currentState = _get();
          set({
            formattedModelList: {
              ...currentState.formattedModelList,
              [provider]: [],
            },
            isLoading: false,
          });
          toast.error(error as string);
          console.error("Error fetching models:", error);
          return [];
        }
      },
      clearModelList: () => {
        set({
          formattedModelList: {},
        });
      },
    };
    return methods;
  },
  {
    name: StoreKey.Config + "-model",
    version: 0.1,
  },
);

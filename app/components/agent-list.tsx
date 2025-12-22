import { useAgentStore, useModelStore } from "../store";
import Image from "next/image";
import { Theme } from "@/app/store";
import { useMemo, useCallback } from "react";
import { useTheme } from "../hooks/use-theme";
import { ProviderIcon } from "./setting/provider-icon";
import { useAppConfig } from "../store";
import { Agent, AgentSource, ModelOption } from "../typing";
import { Switch } from "./shadcn/switch";
import { Button } from "./shadcn/button";
import { useTranslation } from "react-i18next";
import { getModelDisplayText } from "../utils/model";

interface AgentItemProps {
  item: Agent;
  onEdit: (item: AgentItemProps["item"]) => void;
}
interface UserModel {
  model: string;
  provider: string;
  endpoint: string;
  apiKey: string | undefined;
  logo_uri: undefined;
  display: string;
}

function AgentItem({ item, onEdit }: AgentItemProps) {
  const theme = useTheme();
  const { t } = useTranslation("settings");
  const models = useAppConfig((s) => s.models);
  const localProviders = useAppConfig((s) => s.localProviders);
  const updateAgent = useAgentStore((s) => s.updateAgent);
  const isBuiltIn = item.source === AgentSource.BuiltIn;
  const formatLocalModels: UserModel[] = localProviders.flatMap((item) =>
    item.models.map((model) => ({
      model: model.value,
      provider: item.provider,
      endpoint: item.default_endpoint,
      apiKey: item.apiKey,
      logo_uri: undefined,
      display: model.value,
    })),
  );

  const modelList = useMemo(() => {
    return [...models, ...formatLocalModels];
  }, [models, formatLocalModels]);

  const currentModel = useMemo(() => {
    return modelList.find((model) => model.model === item.model.name);
  }, [modelList, item.model.name]);

  const formattedModelListMap = useModelStore(
    (state) => state.formattedModelList,
  );

  const getDisplayText = useCallback(
    (modelItem: ModelOption | UserModel): string => {
      return getModelDisplayText(
        {
          model: modelItem.model,
          provider: modelItem.provider,
          display: modelItem.display,
          apiKey: "apiKey" in modelItem ? modelItem.apiKey : undefined,
        },
        formattedModelListMap,
      );
    },
    [formattedModelListMap],
  );

  const handleSwitch = async (checked: boolean) => {
    if (checked !== item.enabled) {
      updateAgent({
        ...item,
        enabled: checked,
      });
    }
  };

  const renderProviderIcon = useCallback(
    (size?: number) => {
      if (currentModel?.logo_uri) {
        return (
          <Image
            src={
              (theme === Theme.Light
                ? currentModel.logo_uri
                : currentModel.dark_logo_uri) ?? ""
            }
            height={size ?? 18}
            width={size ?? 18}
            alt="model"
          ></Image>
        );
      }
      return (
        <>
          <ProviderIcon
            provider={currentModel?.provider ?? ""}
            className={size ? `size-[${size}px]` : "size-4.5"}
          />
        </>
      );
    },
    [currentModel, theme],
  );
  return (
    <div
      key={item.id}
      className="min-h-38 flex flex-col justify-between gap-4 border border-[#E8ECEF] dark:border-[#232627] rounded-sm px-2.5 py-3"
    >
      <div className="flex gap-2.5">
        <div className="size-7.5 flex-center cursor-default rounded-full bg-[#F3F5F7] dark:bg-[#232627]">
          {item.avatar}
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="flex justify-between items-center">
            <span className="text-[#141718] dark:text-[#FEFEFE]">
              {item.name}
            </span>
            {isBuiltIn ? (
              <div className="bg-[#E8ECEF] dark:bg-[#343839] text-[#6C7275] dark:text-[#E8ECEF] rounded-2xl text-xs w-max px-1.5 py-0.5">
                {t("agent.default")}
              </div>
            ) : (
              <Switch
                checked={item.enabled}
                onCheckedChange={async (checked) => {
                  await handleSwitch(checked);
                }}
              />
            )}
          </div>
          <p className="min-h-[3lh] w-full text-xs text-[#6C7275] leading-4.5 break-words line-clamp-3">
            {item.description}
          </p>
        </div>
      </div>
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1 pl-1.5">
          <div className="shrink-0">{renderProviderIcon()}</div>
          <p className="text-sm">
            {currentModel ? getDisplayText(currentModel) : ""}
          </p>
        </div>
        <Button
          onClick={() => onEdit(item)}
          className="h-7 bg-transparent text-main text-sm font-medium border border-main hover:bg-[#00AB66] dark:hover:bg-[#00D47E] hover:text-[#FEFEFE] dark:hover:text-[#101213]"
        >
          {t("agent.edit")}
        </Button>
      </div>
    </div>
  );
}

export default function AgentList({
  agents,
  onEdit,
}: {
  agents: Agent[];
  onEdit: (agent: AgentItemProps["item"]) => void;
}) {
  return (
    <>
      <div
        className="scroll-container h-full -mr-2"
        style={{ maxHeight: "calc(100% - 80px)" }}
      >
        <div className="grid grid-cols-1 @xss:grid-cols-2 @headerMd:grid-cols-3 gap-3.5">
          {agents.map((item) => (
            <AgentItem item={item} key={item.id} onEdit={onEdit} />
          ))}
        </div>
      </div>
    </>
  );
}

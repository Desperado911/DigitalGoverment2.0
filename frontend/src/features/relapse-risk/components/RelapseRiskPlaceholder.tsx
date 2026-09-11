import { Panel, PanelTitle } from "@/shared/components/Panel";

export function RelapseRiskPlaceholder() {
  return (
    <Panel>
      <PanelTitle>Риск срыва</PanelTitle>
      <p className="mt-3 max-w-prose text-sm text-muted-foreground">
        Скоринг риска появится отдельным API. Сейчас раздел открыт только
        консультантам и выше, чтобы граница доступа уже совпадала с
        будущим эндпоинтом.
      </p>
    </Panel>
  );
}

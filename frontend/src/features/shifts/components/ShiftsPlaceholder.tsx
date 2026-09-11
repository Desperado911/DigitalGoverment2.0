import { Panel, PanelTitle } from "@/shared/components/Panel";

export function ShiftsPlaceholder() {
  return (
    <Panel>
      <PanelTitle>Смены</PanelTitle>
      <p className="mt-3 max-w-prose text-sm text-muted-foreground">
        Раздел появится позже: расписание смен персонала и кто сейчас на
        площадке. Эндпоинта ещё нет — карточка нужна, чтобы место в меню
        уже было привычным.
      </p>
    </Panel>
  );
}

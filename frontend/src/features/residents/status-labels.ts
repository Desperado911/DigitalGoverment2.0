const labels: Record<string, string> = {
  resident: "Резидент",
  volunteer: "Волонтёр",
  intern: "Интерн",
  consultant: "Консультант",
  senior_consultant: "Старший консультант",
  chief: "Начальник",
  admin: "Админ",
};

export function personStatusLabel(status: string): string {
  return labels[status] ?? status;
}

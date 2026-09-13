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

const taskLabels: Record<string, string> = {
  issued: "Выдано",
  in_progress: "В работу",
  submitted: "На проверку",
  accepted: "Принять",
  rejected: "Отклонить",
};

export function taskStatusLabel(status: string): string {
  return taskLabels[status] ?? status;
}


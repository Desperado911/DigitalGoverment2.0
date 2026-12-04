const labels: Record<string, string> = {
  resident: "Резидент",
  volunteer: "Волонтёр",
  intern: "Интерн",
  consultant: "Консультант",
  senior_consultant: "Старший консультант",
  chief: "Начальник",
  director: "Директор",
  program_lead: "Руководитель программы",
  admin: "Админ",
};

export function personStatusLabel(status: string): string {
  return labels[status] ?? status;
}

const taskLabels: Record<string, string> = {
  issued: "Выдано",
  in_progress: "В процессе",
  closed: "Закрыто",
};

export function taskStatusLabel(status: string): string {
  return taskLabels[status] ?? status;
}


export interface DutyRoleConfig {
  name: string;
  isSenior: boolean;
  defaultWeeks: number;
  aliases?: string[];
  description?: string;
}

export const DUTY_ROLES: DutyRoleConfig[] = [
  // ВИ функции (Впереди Идущие — 3 недели)
  {
    name: "Президент",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["Президент"],
    description: "Впереди Идущий: общее руководство домом",
  },
  {
    name: "Н.С.О",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["НСО", "Н.С.О.", "Начальник службы оздоровления"],
    description: "Впереди Идущий: начальник службы оздоровления",
  },
  {
    name: "Шеф Кухни",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["ШК", "Шеф-повар"],
    description: "Впереди Идущий: организация кухни и питания",
  },
  {
    name: "Хозяин Дома",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["ХД"],
    description: "Впереди Идущий: порядок и хозяйственная часть",
  },
  {
    name: "Айболит",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["Айболит", "Медик"],
    description: "Впереди Идущий: контроль здоровья и медикаментов",
  },
  {
    name: "Выд.Ответ.",
    isSenior: true,
    defaultWeeks: 3,
    aliases: ["ВЫДОТВЕТ", "Выдающий ответственный", "Выд. ответ."],
    description: "Впереди Идущий: выдающий ответственный",
  },

  // Идущие функции (2 недели)
  {
    name: "Ш.Р.Р.",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["ШРР"],
    description: "Школа развития резидентов",
  },
  {
    name: "Фотокор",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["Фотокорреспондент"],
    description: "Фото- и видеофиксация мероприятий",
  },
  {
    name: "Огородник",
    isSenior: false,
    defaultWeeks: 2,
    description: "Уход за теплицей и участком",
  },
  {
    name: "Б.П.К.",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["БПК"],
    description: "Банно-прачечный комплекс",
  },
  {
    name: "Чел.огня",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["Человек огня", "Чел. огня"],
    description: "Контроль отопления / котельной / камина",
  },
  {
    name: "Чайханчик",
    isSenior: false,
    defaultWeeks: 2,
    description: "Организация чаепитий и чайной зоны",
  },
  {
    name: "Дискомен",
    isSenior: false,
    defaultWeeks: 2,
    description: "Музыкальное сопровождение и техника",
  },
  {
    name: "Физорг",
    isSenior: false,
    defaultWeeks: 2,
    description: "Проведение зарядок и спорт-мероприятий",
  },
  {
    name: "Мас.зат.",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["Мас. зат.", "Мастер затей"],
    description: "Организация досуга и творческих затей",
  },
  {
    name: "Хр.вр.",
    isSenior: false,
    defaultWeeks: 2,
    aliases: ["Хр. вр.", "Хранитель времени"],
    description: "Контроль расписания и звонков",
  },
  {
    name: "Цветовод",
    isSenior: false,
    defaultWeeks: 2,
    description: "Полив и уход за комнатными растениями",
  },
  {
    name: "Животновод",
    isSenior: false,
    defaultWeeks: 2,
    description: "Уход и кормление животных",
  },
  {
    name: "Светлячок",
    isSenior: false,
    defaultWeeks: 2,
    description: "Контроль освещения, электрики и энергосбережения",
  },
  {
    name: "Бухгалтер",
    isSenior: false,
    defaultWeeks: 2,
    description: "Учёт и отчётность",
  },
  {
    name: "Кварцовщик",
    isSenior: false,
    defaultWeeks: 2,
    description: "Кварцевание и дезинфекция помещений",
  },
];


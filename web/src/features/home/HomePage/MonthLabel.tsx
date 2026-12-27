import '.././HomePage.css';

export const monthLabel = (ym: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(`${ym}-01T00:00:00`));

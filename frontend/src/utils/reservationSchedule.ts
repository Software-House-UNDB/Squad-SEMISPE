import type { SpaceSchedule } from '../services/reservations.service';

export function localParkTime(now = new Date()): { today: string; nowMinutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (key: string) => parts.find((part) => part.type === key)!.value;
  return {
    today: [get('year'), get('month'), get('day')].join('-'),
    nowMinutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/** Agora no horário do Parque, no formato YYYY-MM-DDTHH:mm */
export function parkDateTime(now = new Date()): string {
  const { today, nowMinutes } = localParkTime(now);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${today}T${pad(Math.floor(nowMinutes / 60))}:${pad(nowMinutes % 60)}`;
}

export function intervalAvailable(schedule: SpaceSchedule, start: string, end: string): boolean {
  // A API usa HH:mm:ss; normaliza também horários de meia hora do formulário.
  const seconds = (value: string) => {
    const [h, m, s = 0] = value.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };
  const from = seconds(start),
    to = seconds(end);
  // Reservas aprovadas e bloqueios da administração tornam o trecho indisponível.
  const unavailable = [...schedule.occupied, ...(schedule.blocked ?? [])];
  return (
    schedule.active &&
    from < to &&
    !unavailable.some((slot) => from < seconds(slot.endTime) && to > seconds(slot.startTime))
  );
}

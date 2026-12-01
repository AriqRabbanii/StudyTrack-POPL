export interface IcsEvent {
  uid: string;
  summary: string;
  location: string;
  start: Date;
  end: Date;
  isAllDay: boolean;
  rrule: Record<string, string> | null;
}

interface ParsedProperty {
  name: string;
  params: Record<string, string>;
  value: string;
}

function unfold(raw: string): string[] {
  const lines: string[] = [];
  for (const line of raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseProperty(line: string): ParsedProperty | null {
  const colonIndex = line.indexOf(':');
  if (colonIndex <= 0) return null;
  const left = line.slice(0, colonIndex);
  const value = line.slice(colonIndex + 1);
  const parts = left.split(';');
  const name = (parts.shift() ?? '').toUpperCase();
  const params: Record<string, string> = {};
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '');
    }
  }
  return { name, params, value };
}

function parseIcsDate(value: string, params: Record<string, string>): Date | null {
  const clean = value.trim();
  const isDateOnly = params.VALUE === 'DATE' || /^\d{8}$/.test(clean);
  if (isDateOnly) {
    const match = /^(\d{4})(\d{2})(\d{2})$/.exec(clean);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  const utc = /Z$/i.test(clean);
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?/.exec(clean.replace(/Z$/i, ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  if (utc) return new Date(Date.UTC(year, month, day, hour, minute, second));
  return new Date(year, month, day, hour, minute, second);
}

function parseRRule(value: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of value.split(';')) {
    const [key, val] = part.split('=');
    if (key && val) result[key.toUpperCase()] = val.toUpperCase();
  }
  return result;
}

export function parseIcs(raw: string): IcsEvent[] {
  const lines = unfold(raw);
  const events: IcsEvent[] = [];
  let current: Record<string, ParsedProperty> | null = null;
  let depth = 0;

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      current = {};
      depth += 1;
      continue;
    }
    if (upper === 'END:VEVENT') {
      if (current) {
        const dtstart = current.DTSTART;
        if (dtstart) {
          const start = parseIcsDate(dtstart.value, dtstart.params);
          const dtend = current.DTEND;
          let end = dtend ? parseIcsDate(dtend.value, dtend.params) : null;
          if (!start) {
            current = null;
            continue;
          }
          if (!end && current.DURATION) {
            const dm = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/i.exec(current.DURATION.value);
            if (dm) {
              const ms =
                (Number(dm[1] ?? 0) * 24 * 60 + Number(dm[2] ?? 0) * 60 + Number(dm[3] ?? 0)) *
                60 *
                1000;
              end = new Date(start.getTime() + ms);
            }
          }
          if (!end || end.getTime() <= start.getTime()) {
            end = new Date(
              start.getTime() + (dtstart.params.VALUE === 'DATE' ? 86_400_000 : 3_600_000),
            );
          }
          events.push({
            uid: unescapeText(current.UID?.value ?? `${start.toISOString()}-${events.length}`),
            summary: unescapeText(current.SUMMARY?.value ?? ''),
            location: unescapeText(current.LOCATION?.value ?? ''),
            start,
            end,
            isAllDay: dtstart.params.VALUE === 'DATE' || /^\d{8}$/.test(dtstart.value.trim()),
            rrule: current.RRULE ? parseRRule(current.RRULE.value) : null,
          });
        }
        current = null;
      }
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (current && depth === 1) {
      const prop = parseProperty(line);
      if (prop) current[prop.name] = prop;
    }
  }

  return events.filter((event) => event.summary.length > 0);
}

/**
 * SM-2 spaced-repetition algorithm (SuperMemo 2).
 * quality: 0-5 self-assessed recall grade.
 * Returns the item's next ease factor, interval and repetition count.
 */
export function sm2(item, quality) {
  let ef = Number(item.ease_factor) || 2.5;
  let interval = Number(item.interval_days) || 0;
  let reps = Number(item.repetitions) || 0;

  if (quality < 3) {
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 6;
    else interval = Math.round(interval * ef);
  }

  ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (ef < 1.3) ef = 1.3;

  return { ease_factor: ef, interval_days: interval, repetitions: reps };
}

export function nextDueDate(intervalDays) {
  const d = new Date();
  d.setDate(d.getDate() + intervalDays);
  return d.toISOString().slice(0, 10);
}

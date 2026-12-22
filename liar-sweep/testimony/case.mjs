export const suspects = [
  { id: 'yunseo', name: '윤서', portrait: 'portrait_0_yunseo.webp' },
  { id: 'sera', name: '세라', portrait: 'portrait_1_sera.webp' },
  { id: 'minjae', name: '민재', portrait: 'portrait_2_minjae.webp' },
  { id: 'haein', name: '해인', portrait: 'portrait_3_haein.webp' },
];

export const rooms = [
  { id: 'sound', name: '음향실' },
  { id: 'storage', name: '보관실' },
  { id: 'editing', name: '편집실' },
  { id: 'screening', name: '영사실' },
];

export const testimonies = [
  { speaker: 'yunseo', subject: 'sera', room: 'sound', quote: '세라는 음향실에 있었어.' },
  { speaker: 'sera', subject: 'haein', room: 'sound', quote: '해인은 음향실에 있었어.' },
  { speaker: 'minjae', subject: 'sera', room: 'storage', quote: '세라는 보관실에 있었어.' },
  { speaker: 'haein', subject: 'yunseo', room: 'editing', quote: '윤서는 편집실에 있었어.' },
];

export function* placements(people, available, assigned = {}) {
  if (people.length === 0) {
    yield assigned;
    return;
  }

  const [person, ...remaining] = people;
  for (const room of available) {
    yield* placements(
      remaining,
      available.filter(id => id !== room),
      { ...assigned, [person]: room },
    );
  }
}

export function findSolutions() {
  const solutions = [];
  for (const assignment of placements(suspects.map(person => person.id), rooms.map(room => room.id))) {
    const lies = testimonies.filter(({ subject, room }) => assignment[subject] !== room);
    if (lies.length === 1) {
      const culprit = lies[0].speaker;
      solutions.push({ assignment, culprit, room: assignment[culprit] });
    }
  }
  return solutions;
}

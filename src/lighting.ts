const phases = {
  dawn: { label: 'Amanecer', icon: 'horizon', image: './assets/cuarto.jpg' },
  day: { label: 'Día', icon: 'sun', image: './assets/cuarto-dia.jpg' },
  dusk: { label: 'Atardecer', icon: 'horizon', image: './assets/cuarto.jpg' },
  night: { label: 'Noche', icon: 'moon', image: './assets/cuarto-noche.jpg' }
};

export function roomTime(date = new Date()) {
  const hours = date.getHours();
  const part = (value: number) => String(value).padStart(2, '0');
  const phase: keyof typeof phases = hours < 6 || hours >= 21 ? 'night' : hours < 8 ? 'dawn' : hours < 18 ? 'day' : 'dusk';
  return { phase, time: `${part(hours)}:${part(date.getMinutes())}`, ...phases[phase] } as const;
}

const frames = new Map<string, HTMLImageElement>();
export function roomFrame(phase: keyof typeof phases = 'dusk', decorated = false, room = 'studio') {
  const path = room === 'corner' ? './assets/rincon-tania.jpg'
    : decorated ? './assets/cuarto-decorable.jpg' : (phases[phase]?.image ?? phases.dusk.image);
  if (!frames.has(path)) {
    const image = new Image();
    image.src = new URL(path, document.baseURI).href;
    frames.set(path, image);
  }
  return frames.get(path)!;
}

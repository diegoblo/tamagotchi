import { useLayoutEffect, useRef, useState } from 'react';
import { change, useGame } from './store.ts';
import { hangOnDesk, type Photo, type Drawing } from './game.ts';
import { makePolaroid, photoDate } from './polaroid.js';
import { downloadPng } from './photos.ts';
import { describePin } from './device.ts';
import { Icon } from './Icon.tsx';

const empty = {
  album: 'La cámara del cuarto guarda tus Polaroids aquí.',
  drawings: 'Guarda un dibujo desde el bloc de Tania.',
  desk: 'Cuelga una Polaroid o un dibujo guardado.'
};

function Card({ item, announce }: { item: Photo | Drawing; announce: (message: string) => void }) {
  const { save } = useGame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const kind = 'image' in item ? 'drawing' : 'photo';
  const noun = kind === 'photo' ? 'Polaroid' : 'dibujo';
  const date = photoDate(item).replace(/  /, ' a las ');
  const pinned = save.desk[kind]?.item?.id === item.id;
  const action = pinned ? 'Descolgar' : 'Colgar';

  useLayoutEffect(() => {
    if (!canvas.current) return;
    let active = true;
    const preview = makePolaroid(document, item, canvas.current);
    void preview.ready.then(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [item]);

  function pin() {
    change(current => hangOnDesk(current, kind, pinned ? null : item));
    describePin(!pinned);
    announce(pinned ? 'Recuerdo descolgado.' : 'Recuerdo colgado en el escritorio.');
  }

  function download() {
    if (canvas.current) return downloadPng(canvas.current, `nolan-${item.id}.png`);
    const drawing = image.current!;
    const output = document.createElement('canvas');
    output.width = drawing.naturalWidth;
    output.height = drawing.naturalHeight;
    output.getContext('2d')!.drawImage(drawing, 0, 0);
    downloadPng(output, `dibujo-${item.id}.png`);
  }

  return <figure className="photo">
    {'image' in item ? <>
      <img ref={image} src={item.image} alt="Dibujo de Tania" onLoad={() => setReady(true)} />
      <time dateTime={new Date(item.time).toISOString()}>{date}</time>
    </> : <canvas ref={canvas} />}
    <figcaption>
      <button className="button" onClick={pin} aria-label={`${action} ${noun} del ${date}`}>{action}</button>
      <button className="icon-button" disabled={!ready} onClick={download} title={'Descargar ' + noun}
        aria-label={`Descargar ${noun} del ${date}`}><Icon name="download" /></button>
    </figcaption>
  </figure>;
}

export function Gallery({ panel }: { panel: keyof typeof empty }) {
  const { save } = useGame();
  const [message, announce] = useState('');
  const items = panel === 'album' ? save.photos : panel === 'drawings' ? save.drawings :
    Object.values(save.desk).flatMap(slot => slot?.item ? [slot.item] : []);
  if (!items.length) return <p>{empty[panel]}</p>;
  return <>
    <div className="album-grid">
      {items.map(item => <Card key={item.id} item={item} announce={announce} />)}
    </div>
    <span className="visually-hidden" role="status">{message}</span>
  </>;
}

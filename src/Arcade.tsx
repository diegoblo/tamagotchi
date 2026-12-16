import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keys, needs, progress } from './game.ts';
import { getSnapshot, change } from './store.ts';
import { rewardPlay } from './device.ts';
import { mountFlight } from './flight.js';
import { isLit, levels } from './stars.ts';
import { icon } from './art.js';

const games = { memory: 'Sigue la huella', flight: 'Entre nubes', stars: 'Constelaciones' };

function Flight() {
  const screen = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { save } = getSnapshot();
    return mountFlight(screen.current, progress(save).stage, save.flightBest, (score: number) => {
      if (score > 0) rewardPlay();
      if (score > getSnapshot().save.flightBest) {
        change(current => ({ ...current, flightBest: Math.max(current.flightBest, score) }));
      }
    });
  }, []);
  return <div className="handheld-screen" ref={screen} />;
}

function Memory() {
  const [sequence, setSequence] = useState<number[]>([]);
  const [lit, setLit] = useState(-1);
  const [input, setInput] = useState(-1);
  const [message, setMessage] = useState(() => 'Tu récord: ' + getSnapshot().save.arcadeBest);
  const first = useRef<HTMLButtonElement>(null);
  const start = useRef<HTMLButtonElement>(null);

  function nextRound(previous: number[]) {
    setLit(-1);
    setInput(-1);
    setMessage('Mira · ronda ' + (previous.length + 1));
    setSequence([...previous, Math.floor(Math.random() * keys.length)]);
  }

  useEffect(() => {
    if (!sequence.length) return;
    const timers: number[] = [];
    let delay = 450;
    for (const index of sequence) {
      timers.push(window.setTimeout(() => setLit(index), delay));
      timers.push(window.setTimeout(() => setLit(-1), delay + 440));
      delay += 630;
    }
    timers.push(window.setTimeout(() => {
      setMessage('Tu turno');
      setInput(0);
    }, delay));
    return () => timers.forEach(clearTimeout);
  }, [sequence]);

  useLayoutEffect(() => { if (input === 0) first.current?.focus(); }, [input]);

  function press(index: number) {
    if (sequence[input] !== index) {
      setInput(-1);
      setMessage(`Fin de la partida. Récord: ${getSnapshot().save.arcadeBest}.`);
      start.current?.focus();
      return;
    }
    if (input + 1 < sequence.length) {
      setInput(input + 1);
      return;
    }
    rewardPlay();
    if (sequence.length > getSnapshot().save.arcadeBest) {
      change(current => ({ ...current, arcadeBest: Math.max(current.arcadeBest, sequence.length) }));
    }
    if (sequence.length === 12) {
      setInput(-1);
      setMessage('¡Has superado las 12 rondas!');
      start.current?.focus();
    } else nextRound(sequence);
  }

  return <>
    <div className="flight-info"><strong>Sigue la huella</strong></div>
    <p className="arcade-help">Repite la secuencia de luces.</p>
    <p data-game-status role="status">{message}</p>
    <div className="arcade-grid">{keys.map((key, index) =>
      <button key={key} ref={index === 0 ? first : null} disabled={input < 0}
        className={`arcade-pad ${key}${lit === index ? ' lit' : ''}`}
        aria-label={needs[key].label} onClick={() => press(index)}
        dangerouslySetInnerHTML={{ __html: icon(needs[key].icon) }} />
    )}</div>
    <div className="dialog-actions">
      <button className="button primary" ref={start} data-start onClick={() => nextRound([])}>
        {sequence.length ? 'Reiniciar partida' : 'Empezar partida'}
      </button>
    </div>
  </>;
}

function Stars() {
  const [level, setLevel] = useState(() => getSnapshot().save.starLevel % levels.length);
  const [remaining, setRemaining] = useState(() => new Set(levels[level]));
  const [moves, setMoves] = useState(0);
  const [hint, setHint] = useState<number>();
  const action = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const won = remaining.size === 0;
  const last = level === levels.length - 1;

  useLayoutEffect(() => {
    if (won) action.current?.focus();
  }, [won]);

  function reset(next: number) {
    setLevel(next);
    setMoves(0);
    setRemaining(new Set(levels[next]));
    setHint(undefined);
  }
  function press(index: number) {
    const next = new Set(remaining);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setRemaining(next);
    setHint(undefined);
    setMoves(moves + 1);
    if (!next.size) {
      rewardPlay();
      if (level + 1 > getSnapshot().save.starLevel) {
        change(current => ({ ...current, starLevel: Math.max(current.starLevel, level + 1) }));
      }
    }
  }

  function help() {
    if (won) {
      reset((level + 1) % levels.length);
      requestAnimationFrame(() => grid.current?.querySelector('button')?.focus());
    } else {
      const [index] = remaining;
      setHint(index);
      grid.current?.querySelectorAll('button')[index].focus();
    }
  }
  let message = 'Reto: resuélvelo en ' + levels[level].length + (level ? ' toques' : ' toque');
  if (hint !== undefined) message = 'Prueba con la estrella ' + (hint + 1);
  if (won) message = last ? '¡Nolan ya tiene su galaxia!' : '¡Cielo completo!';
  return <>
    <div className="flight-info"><strong>Cielo {level + 1} / {levels.length}</strong><span>Toques: {moves}</span></div>
    <p className="arcade-help">Enciende todas las estrellas. Cada toque invierte la elegida y sus vecinas en cruz.</p>
    <div className="star-sky"><div className="star-grid" ref={grid}>
      {Array.from({ length: 9 }, (_, index) => {
        const lit = isLit(index, remaining);
        return <button key={index} aria-label={'Estrella ' + (index + 1)} aria-pressed={lit}
          disabled={won} className={hint === index ? 'hint' : ''} onClick={() => press(index)}>{lit ? '★' : '☆'}</button>;
      })}
    </div></div>
    <p data-game-status role="status">{message}</p>
    <div className="dialog-actions">
      <button className="button" data-reset onClick={() => reset(level)}>Reiniciar</button>
      <button className="button primary" data-hint ref={action} onClick={help}>{won ? (last ? 'Volver a jugar' : 'Siguiente') : 'Pista'}</button>
    </div>
  </>;
}

export function Arcade() {
  const [game, select] = useState<keyof typeof games>('flight');
  const [round, restart] = useState(0);
  return <>
    <div className="arcade-tabs" aria-label="Juegos del arcade">
      {(Object.keys(games) as Array<keyof typeof games>).map(key =>
        <button key={key} className="button" data-game={key} aria-pressed={game === key}
          onClick={() => { select(key); restart(round + 1); }}>{games[key]}</button>
      )}
    </div>
    <div className="handheld" key={round}>
      <div className="handheld-grip left" aria-hidden="true"><i /><b /></div>
      {game === 'flight' ? <Flight /> : <div className="handheld-screen">
        {game === 'memory' ? <Memory /> : <Stars />}
      </div>}
      <div className="handheld-grip right">
        <button data-handheld-jump aria-label="Saltar" hidden={game !== 'flight'}>A</button>
        <i aria-hidden="true" /><b aria-hidden="true" />
      </div>
    </div>
  </>;
}

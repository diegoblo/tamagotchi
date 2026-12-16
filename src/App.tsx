import { useLayoutEffect, useState } from 'react';
import { careKeys, litterStatus, needs, stages, meter, growthMood, progress } from './game.ts';
import { roomTime } from './lighting.ts';
import { useGame } from './store.ts';
import { Icon } from './Icon.tsx';
import { Dialog, type Panel } from './Dialog.tsx';
import { mountDevice } from './device.ts';

const growthLabels = {
  settling: ['Acomodándose', 'Sus primeros cuidados le ayudan a crecer.'],
  together: ['Cogiendo confianza', 'Le sienta bien pasar un rato contigo.'],
  thriving: ['Creciendo bien', 'Los cuidados de Tania le están sentando genial.'],
  returning: ['Le apetece compañía', 'Nolan tiene ganas de volver a pasar un rato contigo.'],
  adult: ['Ya es adulto', 'Sigue disfrutando de vuestros ratitos juntos.']
};

function Meters({ small = false }) {
  const { save, now } = useGame();
  return careKeys.map(key => {
    const need = key === "clean" ? { label: "Limpieza", icon: "scoop" } : needs[key];
    const value = key === "clean" ? Math.round((3 - litterStatus(save, now).waste) * 100 / 3) : meter(save, key, now);
    return small ? (
      <div key={key} className={"small-meter " + key}>
        <Icon name={need.icon} title={need.label} />
        <progress id={"small-" + key} aria-label={need.label} max={100} value={value} />
      </div>
    ) : (
      <div key={key} className={"meter " + key}>
        <span className="meter-label"><Icon name={need.icon} />{need.label}</span>
        <progress id={"meter-" + key} aria-label={need.label} max={100} value={value} />
        <span id={"value-" + key} className="meter-number" aria-hidden="true">{value}%</span>
      </div>
    );
  });
}

function Device() {
  const { save, now } = useGame();
  const { stage } = progress(save);
  const light = roomTime(new Date(now));
  return (
    <section id="device" aria-label="Cuida de Nolan">
      <div className="console">
        <div className="console-head">
          <span><i></i><select id="room-choice" className="room-choice" aria-label="Habitación"><option value="studio">Estudio de Nolan</option><option value="corner">Rincón de Tania</option></select></span>
          <span id="stage-badge" className="stage-badge">{stages[stage].title}</span>
          <button id="decorate" className="button decorate-trigger" type="button" aria-expanded="false" aria-controls="decor-editor"><Icon name="artwork" /><span>Decorar</span></button>
          <button id="floating-sound" className="icon-button mini-close" type="button" aria-label="Activar música" aria-pressed="false" title="Música"><Icon name="muted" /></button>
          <button id="return-window" type="button" className="icon-button mini-close" title="Volver a la ventana principal" aria-label="Volver a la ventana principal"><Icon name="pip" /></button>
        </div>
        <div className="room" id="room" data-phase={light.phase} data-stage={stage}>
          <img src={light.image} className="backdrop" id="backdrop" alt="" draggable={false} />
          <img src="./assets/cuarto-decorable.jpg" className="backdrop decor-backdrop" alt="" draggable={false} />
          <img src="./assets/rincon-tania.jpg" className="backdrop corner-backdrop" alt="" draggable={false} />
          <div id="room-shade" className="room-shade"></div>
          <div id="decor-layer" className="decor-layer" aria-label="Objetos del cuarto"></div>
          <span className="room-clock" id="room-clock" aria-label={"Hora local " + light.time + ". " + light.label + "."}><Icon name={light.icon} /> <span id="clock">{light.time}</span></span>
          <span className="litter-status" id="litter-status" role="status" hidden></span>
          <button id="desk-gallery" className="desk-gallery" type="button" aria-label="Ver lo que hay colgado en el escritorio" hidden></button>
          <div id="litter-box" className="litter-box" role="group" aria-label="Arenero" aria-describedby="litter-status">
            <canvas width="48" height="26" aria-hidden="true"></canvas>
            <div id="litter-drops" hidden></div>
          </div>
          <canvas id="nap-basket" className="nap-basket" width="144" height="144" aria-hidden="true"></canvas>
          <div className="pet-wrap" id="pet-wrap">
            <div className="pet-shadow"></div>
            <canvas width="96" height="96" id="pet" aria-label={"Nolan, gato " + stages[stage].title.toLowerCase()} role="img"></canvas>
            <span id="pet-effect" aria-hidden="true"></span>
          </div>
          <div id="care-scene" className="care-scene" hidden>
            <button id="care-target" className="care-target" type="button" aria-describedby="pet-message"></button>
            <span id="care-pointer" className="care-pointer" aria-hidden="true" hidden></span>
            <span id="ball-shadow" className="ball-shadow" aria-hidden="true" hidden></span>
            <span id="care-prop" className="care-prop" aria-hidden="true" hidden></span>
            <div id="food-tray" className="food-tray" role="group" aria-label="Elegir comida" hidden></div>
          </div>
          <button id="camera" className="camera" type="button" title="Hacer una Polaroid" aria-label="Hacer una Polaroid"><Icon name="camera" /></button>
        </div>
        <div className="console-foot">
          <span className="pet-message" id="pet-message" role="status" aria-live="polite">Nolan se despereza. ¡Hola, Tania!</span>
          <button id="vet" className="button vet" type="button" aria-label="Llevar a Nolan al veterinario" hidden><Icon name="vet" />Veterinario</button>
          <span className="speaker" aria-hidden="true"></span>
          <button id="cancel-care" className="icon-button cancel-care" type="button" aria-label="Salir del cuidado" hidden><Icon name="close" /></button>
        </div>
      </div>

      <section id="decor-editor" className="decor-editor panel" hidden aria-labelledby="decor-title">
        <div className="decor-heading">
          <h2 id="decor-title">Decorar el cuarto</h2>
          <div className="decor-actions">
            <button id="decor-cancel" className="button" type="button">Cancelar</button>
            <button id="decor-save" className="button primary" type="button">Guardar cuarto</button>
          </div>
        </div>
        <p className="decor-hint" id="decor-hint">Arrastra una pieza del catálogo al cuarto. Tira de su esquina para cambiar el tamaño. Puedes usar Intro y las flechas con el teclado.</p>
        <div id="decor-selection" className="decor-selection" hidden>
          <strong id="decor-selected-name"></strong>
          <div className="decor-actions">
            <button id="decor-smaller" className="icon-button" type="button" aria-label="Hacer más pequeño" title="Hacer más pequeño">−</button>
            <button id="decor-larger" className="icon-button" type="button" aria-label="Hacer más grande" title="Hacer más grande">+</button>
            <select id="decor-view" className="button" aria-label="Vista del mueble"><option value="front">De frente</option><option value="flip">Invertido</option><option value="rear">De espaldas</option><option value="angle">Tres cuartos</option></select>
            <button id="decor-bring-front" className="icon-button" type="button" aria-label="Traer al frente" title="Traer al frente">↑</button>
            <button id="decor-send-back" className="icon-button" type="button" aria-label="Enviar al fondo" title="Enviar al fondo">↓</button>
            <button id="decor-remove" className="button" type="button">Quitar</button>
          </div>
        </div>
        <div className="decor-filters" aria-label="Colecciones del catálogo">
          <button className="button" type="button" data-decor-group="furniture" aria-pressed="true">Muebles</button>
          <button className="button" type="button" data-decor-group="accents" aria-pressed="false">Detalles</button>
          <button className="button" type="button" data-decor-group="corner" aria-pressed="false">Rincón de Tania</button>
          <button className="button winter-filter" type="button" data-decor-group="winter" aria-pressed="false"><Icon name="sparkle" />Navidad</button>
        </div>
        <p id="decor-season" className="decor-season" hidden>Navidad en casa · del 1 de diciembre al 6 de enero</p>
        <div id="decor-catalog" className="decor-catalog"></div>
        <div className="decor-bottom">
          <span id="decor-status" role="status"></span>
          <div className="decor-actions">
            <button id="decor-undo" className="button" type="button" disabled>Deshacer</button>
            <button id="decor-empty" className="button" type="button">Vaciar</button>
            <button id="decor-original" className="button" type="button">Cuarto original</button>
          </div>
        </div>
      </section>

      <div className="care-actions" aria-label="Acciones de cuidado">
        <button type="button" data-care="food" aria-pressed="false" className="care food"><Icon className="action-icon" name="bowl" />Comer</button>
        <button type="button" data-care="play" aria-pressed="false" className="care play"><Icon className="action-icon" name="game" />Jugar</button>
        <button type="button" data-care="love" aria-pressed="false" className="care love"><Icon className="action-icon" name="hand" />Mimos</button>
        <button type="button" data-care="brush" aria-pressed="false" className="care brush"><Icon className="action-icon" name="brush" />Cepillar</button>
        <button type="button" data-care="rest" aria-pressed="false" className="care rest"><Icon className="action-icon" name="moon" /><span id="rest-label">Siesta</span></button>
        <button type="button" id="clean" className="care clean" aria-label="Limpiar el arenero" aria-pressed="false" aria-describedby="litter-status"><Icon className="action-icon" name="scoop" />Limpiar</button>
      </div>
      <div className="floating-meters" id="floating-meters" aria-label="Estado de Nolan"><Meters small /></div>
    </section>
  );
}

function Sidebar({ open }: { open: (panel: Panel) => void }) {
  const { save } = useGame();
  const { stage, total } = progress(save);
  const next = stages[stage + 1];
  const level = next ? stage + (total - stages[stage].day) / (next.day - stages[stage].day) : stage;
  const growth = growthMood(save);
  const [label, hint] = growthLabels[growth];
  const count = save.photos.length;
  return (
  <aside className="sidebar" aria-label="Partida de Nolan">
    <section className="panel status-panel" aria-labelledby="status-title">
      <h2 id="status-title"><Icon name="heart" /> ¿Cómo está Nolan?</h2>
      <div id="meters" className="meters"><Meters /></div>
    </section>
    <section className="panel growth-panel" data-mood={growth} aria-label="Crecimiento de Nolan">
      <Icon className="growth-icon" name="sprout" />
      <div id="growth-status"><h2 id="growth-title">{label}</h2>
        <p id="growth-hint">{hint}</p></div>
      <div className="growth-levels">
        <ol id="growth-stages" aria-label="Etapas de crecimiento">
          {stages.map(({ title }, index) => <li key={title} className={index <= stage ? "reached" : undefined}
            aria-current={index === stage ? "step" : undefined}>{title}</li>)}
        </ol>
        <progress id="growth-progress" aria-label="Progreso de crecimiento" max={stages.length - 1} value={level}
          aria-valuetext={next ? stages[stage].title + ", avanzando hacia " + next.title.toLowerCase() : "Adulto, todas las etapas completadas"} />
      </div>
    </section>
    <section className="panel album-panel">
      <button type="button" className="album-trigger" data-dialog="album" onClick={() => open("album")}>
        <Icon className="album-icon" name="camera" />
        <span><strong>Álbum de Polaroids</strong><small id="album-count">{count ? count + (count === 1 ? " recuerdo" : " recuerdos") : "Guarda su primera foto"}</small></span>
        <Icon className="album-open" name="chevron" />
      </button>
    </section>
    <section id="decor-carrier" className="panel decor-carrier" hidden aria-label="Nolan espera en su transportín">
      <div className="carrier-scene"><img src="./assets/transportin.png" alt="" /><canvas id="carrier-cat" width="96" height="96" aria-hidden="true"></canvas><canvas id="carrier-reaching" width="96" height="96" aria-hidden="true"></canvas><span className="carrier-door" aria-hidden="true"></span></div>
      <p>Nolan espera a que termines de decorar.</p>
    </section>
  </aside>
  );
}

export function App() {
  const { status } = useGame();
  const [panel, open] = useState<Panel | null>(null);
  useLayoutEffect(() => { mountDevice(open); }, []);
  return <>
    <header className="topbar">
      <div className="top-inner">
        <a className="brand" href="./"><Icon className="brand-icon" name="paw" /><span>Nolan <em>de bolsillo</em></span></a>
        <nav className="tools" aria-label="Controles de la aplicación">
          <button id="theme" className="icon-button" type="button" aria-label="Modo oscuro" aria-pressed="false" title="Modo oscuro"><Icon name="moon" /></button>
          <button id="sound" className="icon-button" type="button" aria-label="Activar música" aria-pressed="false" title="Música"><Icon name="muted" /></button>
          <button id="account" className="button account" type="button" data-dialog="account" onClick={() => open("account")} aria-label="Cuenta y sincronización"><Icon name="cloud" /><span>Cuenta</span></button>
          <button id="install" className="button install" type="button"><Icon name="download" /><span>Instalar</span></button>
          <button id="float" className="button primary" type="button" aria-pressed="false"><Icon name="pip" /><span>Ventana flotante</span></button>
        </nav>
      </div>
    </header>

    <main className="shell">
      <section className="intro" aria-label="Bienvenida">
        <div>
          <p className="eyebrow"><Icon name="sparkle" /> UN REGALO PARA TANIA</p>
          <h1>Hola, Tania<span>.</span></h1>
          <p className="intro-copy">Un rinconcito para cuidar de Nolan, día a día.</p>
        </div>
        <span className="local-save"><i></i><span id="save-state">{status}</span></span>
      </section>

      <div className="layout">
        <div className="main-column" id="device-home">
          <Device />
          <div id="floating-placeholder" className="floating-placeholder panel" hidden>
            <Icon className="action-icon" name="pip" />
            <h2>Nolan está en su ventanita</h2>
            <button type="button" id="restore" className="button primary">Traer a Nolan de vuelta</button>
          </div>

          <section className="studio panel" aria-labelledby="studio-title">
            <div><h2 id="studio-title">El rincón de Tania</h2><p>Dibuja con Nolan o échale una partida.</p></div>
            <div className="studio-actions">
              <button className="button" type="button" data-dialog="drawing" onClick={() => open("drawing")}><Icon name="pencil" /> Dibujar</button>
              <button className="button" type="button" data-dialog="drawings" onClick={() => open("drawings")}><Icon name="artwork" /> Dibujos</button>
              <button className="button" type="button" data-dialog="arcade" onClick={() => open("arcade")}><Icon name="game" /> Arcade</button>
            </div>
          </section>
        </div>

        <Sidebar open={open} />
      </div>

      <footer><Icon name="heart" /> Para Tania, con amor.</footer>
    </main>
    {panel && <Dialog panel={panel} close={() => open(null)} />}
  </>;
}

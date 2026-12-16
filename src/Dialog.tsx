import { useLayoutEffect, useRef, useState } from 'react';
import { cloud, useGame } from './store.ts';
import { DRAWING_COUNT } from './game.ts';
import { Gallery } from './Gallery.tsx';
import { mountDrawing } from './drawing.ts';
import { Icon } from './Icon.tsx';
import { Arcade } from './Arcade.tsx';

const titles = {
  drawings: 'Dibujos guardados', desk: 'Sobre el escritorio',
  album: 'Álbum de Polaroids', drawing: 'Bloc de Tania', arcade: 'Arcade',
  account: 'Tu partida en la nube', 'float-help': 'Ventana flotante', 'install-help': 'Instalar a Nolan'
};
export type Panel = keyof typeof titles;

function Drawing() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { mountDrawing(canvas.current!.parentElement!); }, []);
  return <>
    <p>El lienzo se guarda automáticamente. Puedes conservar tus {DRAWING_COUNT} últimos dibujos guardados y colgar uno sobre el escritorio.</p>
    <canvas ref={canvas} id="sketch" width={640} height={350} aria-label="Lienzo para dibujar" />
    <div className="palette" aria-label="Colores" />
    <div className="dialog-actions">
      <button className="button primary" type="button" data-save-drawing disabled>Guardar dibujo</button>
      <button className="button" type="button" data-hang-drawing disabled>Guardar y colgar</button>
      <button className="button" type="button" data-clear>Limpiar lienzo</button>
      <button className="button" type="button" data-export><Icon name="download" /> Descargar</button>
      <span role="status" data-sketch-feedback />
    </div>
  </>;
}

function Account() {
  const { code, status } = useGame();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function connect(token?: string) {
    setPending(true);
    setMessage('Conectando…');
    try {
      await cloud.connect(token);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo conectar.');
    } finally {
      setPending(false);
    }
  }

  if (code) return <>
    <p>En el otro dispositivo, abre el juego, entra en <strong>Cuenta</strong> y pega tu código.</p>
    <label className="account-field">Tu código de acceso<input id="device-code" ref={input} value={code} readOnly /></label>
    <div className="dialog-actions">
      <button className="button primary" data-copy-code onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setMessage('Código copiado.');
        } catch { input.current?.select(); }
      }}>Copiar código</button>
      <button className="button" data-save-now onClick={async () => {
        setMessage('Sincronizando…');
        await cloud.sync();
        setMessage('');
      }}>Sincronizar ahora</button>
      <button className="button" data-sign-out onClick={() => {
        setMessage('');
        cloud.disconnect();
      }}>Cerrar sesión</button>
    </div>
    <p id="account-status" role="status">{message || status}</p>
  </>;

  return <>
    <p>Si ya cuidas a Nolan en este dispositivo, crea aquí el código para llevarte tu partida al iPad.</p>
    <button className="button primary" data-create-code disabled={pending} onClick={() => connect()}>Crear código con esta partida</button>
    <form className="account-form" onSubmit={event => {
      event.preventDefault();
      void connect(String(new FormData(event.currentTarget).get('code')));
    }}>
      <label className="account-field">Ya tengo un código<input name="code" autoCapitalize="characters" spellCheck={false} autoComplete="off" required /></label>
      <button className="button" disabled={pending} type="submit">Entrar</button>
    </form>
    <p data-account-message role="status">{message}</p>
  </>;
}

export function Dialog({ panel, close }: { panel: Panel; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { ref.current!.showModal(); }, []);
  return <dialog id="dialog" ref={ref} aria-labelledby="dialog-title" onClose={close}>
    <div className="dialog-wrap">
      <div className="dialog-head">
        <h2 id="dialog-title">{titles[panel]}</h2>
        <form method="dialog"><button className="icon-button" aria-label="Cerrar" type="submit"><Icon name="close" /></button></form>
      </div>
      <div id="dialog-content">
        {panel === 'account' && <Account />}
        {panel === 'drawing' && <Drawing />}
        {(panel === 'album' || panel === 'drawings' || panel === 'desk') && <Gallery panel={panel} />}
        {panel === 'arcade' && <Arcade />}
        {panel === 'float-help' && <>
          <p>Abre el juego como página principal en Chrome o Microsoft Edge para usar este botón.</p>
          <p>En Windows también puedes instalar el juego como aplicación y fijar su ventana con <kbd>Win</kbd> + <kbd>Ctrl</kbd> + <kbd>T</kbd> si tienes activado Siempre visible en PowerToys.</p>
          <p><a href="https://learn.microsoft.com/es-es/windows/powertoys/always-on-top" target="_blank" rel="noopener">Siempre visible en PowerToys</a></p>
        </>}
        {panel === 'install-help' && <>
          <p>En Chrome o Microsoft Edge, abre el juego y usa el botón de instalación de la barra de direcciones o la opción <strong>Instalar esta página como aplicación</strong> en el menú.</p>
          <p>En Safari para iPad, toca <strong>Compartir</strong> y después <strong>Añadir a pantalla de inicio</strong>.</p>
          <p>Puedes llevarte la partida a otro dispositivo desde <strong>Cuenta</strong>.</p>
        </>}
      </div>
    </div>
  </dialog>;
}

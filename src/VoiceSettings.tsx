import { useEffect, useRef, useState } from "react";
import { selected, selectAlex, synthesize } from "./alex";
import { unlock } from "./storage";
export function VoiceSettings() {
  const [active, setActive] = useState(selected);
  const [step, update] = useState<number>();
  const [error, report] = useState(false);
  const preview = useRef<HTMLAudioElement>(null);
  const stop = useRef<() => void>(undefined);
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );
  function choose() {
    preview.current?.pause();
    report(false);
    if (active) {
      selectAlex(false);
      setActive(false);
      return;
    }
    if (step !== undefined) {
      stop.current?.();
      update(undefined);
      return;
    }
    unlock();
    update(0);
    stop.current = synthesize(
      "",
      () => {
        selectAlex(true);
        setActive(true);
        update(undefined);
      },
      () => {
        report(true);
        update(undefined);
      },
      update,
    );
  }
  return (
    <section className="alex">
      <strong>Voz del profe · Alex</strong>
      <p>Escuchá una muestra en español. La voz se genera en tu dispositivo.</p>
      <audio
        controls
        preload="metadata"
        aria-label="Muestra de Alex"
        ref={preview}
        src="./engine/alex.wav"
      />
      <button className="primary" onClick={choose}>
        {active
          ? "Volver a la voz anterior"
          : step !== undefined
            ? "Cancelar"
            : "Usar a Alex gratis · 113 MB"}
      </button>
      <small role="status">
        {error
          ? "No se pudo cargar Alex. Seguís con la voz anterior."
          : active
            ? "Alex está activo. Puede tardar unos segundos en hablar. Si silenciaste al profe, tocá «Escuchar» en Aprender."
            : step !== undefined
              ? step === 6
                ? "Preparando la voz…"
                : "Descargando la voz… " + step + " de 6 partes"
              : "Se descarga al activarlo. Te conviene usar wifi."}
      </small>
    </section>
  );
}

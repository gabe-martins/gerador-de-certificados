import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, PenLine, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { ErrorBox, Modal } from "../components/ui";
import { PdfCanvas } from "../components/PdfPreview";

type Saved = {
  enabled: boolean;
  custom: boolean;
  brightness: number;
  contrast: number;
  offset_x: number;
  offset_y: number;
};
const controls = [
  ["brightness", "Brilho", 50, 150, "%"],
  ["contrast", "Contraste", 50, 200, "%"],
  ["offset_x", "Posição horizontal", -20, 20, " mm"],
  ["offset_y", "Posição vertical", -20, 20, " mm"],
] as const;

export function Signature() {
  const [saved, setSaved] = useState<Saved>(),
    [values, setValues] = useState<Saved>(),
    [file, setFile] = useState<File>(),
    [bytes, setBytes] = useState<Uint8Array>(),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [removing, setRemoving] = useState(false),
    // Remounting the file input is the only way to clear it.
    [inputKey, setInputKey] = useState(0);
  function load(data: Saved) {
    setSaved(data);
    setValues(data);
    setFile(undefined);
    setInputKey((x) => x + 1);
  }
  useEffect(() => {
    void api<Saved>("/api/assinatura")
      .then(load)
      .catch((e) => setError(e.message));
  }, []);
  function form() {
    const body = new FormData();
    if (file) body.append("file", file);
    for (const [key] of controls) body.append(key, String(values![key]));
    return body;
  }
  useEffect(() => {
    if (!values?.enabled) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/assinatura/preview", {
          method: "POST",
          body: form(),
          signal: abort.signal,
        });
        if (!response.ok) throw new Error((await response.json()).detail);
        setBytes(new Uint8Array(await response.arrayBuffer()));
        setError("");
      } catch (e: any) {
        if (e.name !== "AbortError") setError(e.message);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [values, file]);
  async function send(init: RequestInit, done: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      load(await api<Saved>("/api/assinatura", init));
      setMessage(done);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!values?.enabled)
    return error ? (
      <div className="batch-full">
        <ErrorBox>{error}</ErrorBox>
      </div>
    ) : null;
  const adjustable = !!file || saved!.custom;
  return (
    <section className="card batch-full signature-card">
      <div className="card-title">
        <PenLine size={21} />
        <h2>Assinatura</h2>
      </div>
      <p className="muted">
        Vale para os próximos certificados. Os já emitidos não mudam. O fundo
        branco da imagem fica transparente.
      </p>
      <div className="signature-layout">
        <div>
          <label>
            Imagem da assinatura (PNG ou JPG, até 5 MB)
            <input
              key={inputKey}
              type="file"
              accept=".png,.jpg,.jpeg"
              onChange={(e) => {
                setFile(e.target.files?.[0]);
                setMessage("");
              }}
            />
          </label>
          {controls.map(([key, label, min, max, unit]) => (
            <label key={key}>
              {label}: {values[key]}
              {unit}
              <input
                type="range"
                min={min}
                max={max}
                value={values[key]}
                disabled={!adjustable}
                onChange={(e) => {
                  setValues({ ...values, [key]: Number(e.target.value) });
                  setMessage("");
                }}
              />
            </label>
          ))}
          <button
            className="text-button"
            disabled={!adjustable}
            onClick={() => setValues({ ...values, offset_x: 0, offset_y: 0 })}
          >
            Centralizar
          </button>
          {error && <ErrorBox>{error}</ErrorBox>}
          {message && <p role="status">{message}</p>}
          <div className="signature-actions">
            <button
              className="primary"
              disabled={busy || !adjustable}
              onClick={() =>
                void send(
                  { method: "PUT", body: form() },
                  "Assinatura salva.",
                )
              }
            >
              {busy ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <CheckCircle2 size={17} />
              )}
              Salvar assinatura
            </button>
            {saved!.custom && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setRemoving(true)}
              >
                <Trash2 size={17} />
                Remover
              </button>
            )}
          </div>
        </div>
        <div>
          <span className="eyebrow">PRÉVIA DO CERTIFICADO</span>
          {bytes && <PdfCanvas bytes={bytes} />}
        </div>
      </div>
      {removing && (
        <Modal title="Remover assinatura" close={() => setRemoving(false)}>
          <p>
            Os próximos certificados deixam de usar a imagem enviada. Os já
            emitidos não mudam.
          </p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setRemoving(false)}>
              Cancelar
            </button>
            <button
              className="primary"
              onClick={() => {
                setRemoving(false);
                void send({ method: "DELETE" }, "Assinatura removida.");
              }}
            >
              Remover
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

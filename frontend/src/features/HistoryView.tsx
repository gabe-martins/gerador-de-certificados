import { useEffect, useState } from "react";

import type { Row, Model, Past } from "../lib/types";

import { api } from "../lib/api";
import { shortDate } from "../lib/forms";
import { useProfile } from "../lib/profile";
import { DateInput } from "../components/DateInput";
import { ErrorBox, Modal, Pagination } from "../components/ui";
import { ModelBadge } from "../components/CertificateFields";

import {
  Search,
  LoaderCircle,
  Printer,
  Copy,
  History,
  Download,
  Trash2,
} from "lucide-react";
export function HistoryView({
  models,
  revision,
  reuse,
}: {
  models: Model[];
  revision: number;
  reuse: (r: Row) => void;
}) {
  const { has_gender } = useProfile();
  const [q, setQ] = useState(""),
    [gender, setGender] = useState(""),
    [model, setModel] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState<{ items: Past[]; total: number }>(),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0),
    // A certificate to delete, or the step (1 or 2) of deleting everything.
    [removing, setRemoving] = useState<Past | 1 | 2>(),
    [typed, setTyped] = useState(""),
    [deleting, setDeleting] = useState(false),
    [deleteError, setDeleteError] = useState("");
  const confirmed = typed.trim().toLowerCase() === "sim";
  function ask(value?: Past | 1 | 2) {
    setRemoving(value);
    setTyped("");
    setDeleteError("");
  }
  async function remove(url: string) {
    setDeleting(true);
    setDeleteError("");
    try {
      await api(url, { method: "DELETE" });
      ask();
    } catch (e: any) {
      setDeleteError(e.message);
    } finally {
      setDeleting(false);
      setReload((x) => x + 1);
    }
  }
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      void api<{ items: Past[]; total: number }>(
        `/api/emissoes?${new URLSearchParams({ q, modelo_id: model, data_inicio: from, data_fim: to, genero: gender, page: String(page) })}`,
        { signal: abort.signal },
      )
        .then((d) => {
          if (!d.items.length && page > 1) return setPage(page - 1);
          setData(d);
          setError("");
          setLoading(false);
        })
        .catch((e) => {
          if (e.name !== "AbortError") {
            setError(e.message);
            setLoading(false);
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [q, model, from, to, gender, page, revision, reload]);
  return (
    <section className="card history-card">
      <div className="filters">
        <label className="search-field">
          <span>Buscar participante</span>
          <div>
            <Search size={18} />
            <input
              placeholder="Nome do participante"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </label>
        <label>
          Modelo
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos os modelos</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {has_gender && (
          <label>
            Gênero
            <select
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              <option value="m">Aluno</option>
              <option value="f">Aluna</option>
            </select>
          </label>
        )}
        <label>
          Data de
          <DateInput
            value={from}
            onChange={(value) => {
              setFrom(value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Até
          <DateInput
            value={to}
            onChange={(value) => {
              setTo(value);
              setPage(1);
            }}
          />
        </label>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {deleteError && !removing && <ErrorBox>{deleteError}</ErrorBox>}
      {!!(data?.total || q || model || from || to || gender) && (
        <button
          className="text-button history-delete-all"
          onClick={() => ask(1)}
        >
          <Trash2 size={15} />
          Excluir todo o histórico
        </button>
      )}
      {loading && (
        <div className="loading-line">
          <LoaderCircle size={17} className="spin" />
          Consultando histórico…
        </div>
      )}
      {data && data.items.length > 0 ? (
        <>
          <div className="table-scroll">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Participante / Local</th>
                  <th>Modelo</th>
                  <th>Data do evento</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={`${r.job_id}-${r.position}`}>
                    <td data-label="Participante">
                      <strong>{r.nome_aluno}</strong>
                      <span className="subline">
                        {r.cidade}/{r.uf}
                      </span>
                      <span className="subline small">
                        Emitido em {shortDate(r.created_at.slice(0, 10))}
                      </span>
                    </td>
                    <td data-label="Graduação">
                      <div className="history-belt">
                        <ModelBadge
                          model={models.find((m) => m.id === r.modelo_id)}
                        />
                        <span>
                          {models.find((m) => m.id === r.modelo_id)?.label}
                        </span>
                      </div>
                    </td>
                    <td data-label="Data">{shortDate(r.data)}</td>
                    <td className="history-actions">
                      <a
                        className="secondary"
                        href={`/api/emissoes/${r.job_id}/certificados/${r.position}/pdf`}
                        download
                      >
                        <Download size={16} />
                        PDF
                      </a>
                      <a
                        className="icon-button"
                        aria-label={`Imprimir certificado de ${r.nome_aluno}`}
                        href={`/api/emissoes/${r.job_id}/certificados/${r.position}/pdf?inline=true`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Printer size={18} />
                      </a>
                      <button
                        className="icon-button"
                        aria-label={`Usar dados de ${r.nome_aluno}`}
                        title="Usar em nova emissão"
                        onClick={() => reuse(r)}
                      >
                        <Copy size={18} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Excluir certificado de ${r.nome_aluno}`}
                        title="Excluir certificado"
                        onClick={() => ask(r)}
                      >
                        <Trash2 size={18} />
                      </button>
                      {r.job_count > 1 && (
                        <a
                          className="text-button small"
                          href={`/api/emissoes/${r.job_id}/pdf`}
                          download
                        >
                          Lote completo
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            total={data.total}
            size={50}
            change={setPage}
          />
        </>
      ) : (
        !loading &&
        !error && (
          <div className="empty-state">
            <History size={34} />
            <h2>
              {q || model || from || to || gender
                ? "Nenhum certificado encontrado"
                : "O histórico começa na primeira conquista"}
            </h2>
            <p>
              {q || model || from || to || gender
                ? "Ajuste a busca ou os filtros para consultar outros registros."
                : "Os certificados emitidos individualmente e em lote aparecerão aqui."}
            </p>
          </div>
        )
      )}
      {removing && (
        <Modal
          title={
            typeof removing === "object"
              ? "Excluir certificado"
              : "Excluir todo o histórico"
          }
          close={() => ask()}
        >
          {typeof removing === "object" ? (
            <p>
              Excluir o certificado de <strong>{removing.nome_aluno}</strong> (
              {models.find((m) => m.id === removing.modelo_id)?.label},{" "}
              {shortDate(removing.data)})? Não é possível desfazer.
            </p>
          ) : removing === 1 ? (
            <>
              <p>
                <strong>Todos</strong> os certificados e PDFs serão apagados,
                inclusive os ocultos pelos filtros. Não é possível desfazer.
              </p>
              <a className="text-button" href="/api/backup" download>
                <Download size={16} />
                Baixar backup antes
              </a>
            </>
          ) : (
            <label>
              Digite sim para confirmar
              <input
                value={typed}
                autoComplete="off"
                onChange={(e) => setTyped(e.target.value)}
              />
            </label>
          )}
          {deleteError && <ErrorBox>{deleteError}</ErrorBox>}
          <div className="modal-actions">
            <button className="secondary" onClick={() => ask()}>
              Cancelar
            </button>
            {removing === 1 ? (
              <button
                key="continue"
                className="primary"
                onClick={() => ask(2)}
              >
                Continuar
              </button>
            ) : (
              <button
                key="delete"
                className="primary"
                disabled={deleting || (removing === 2 && !confirmed)}
                onClick={() =>
                  void remove(
                    typeof removing === "object"
                      ? `/api/emissoes/${removing.job_id}/certificados/${removing.position}`
                      : "/api/emissoes?confirmacao=sim",
                  )
                }
              >
                {deleting && <LoaderCircle size={17} className="spin" />}
                {removing === 2 ? "Excluir tudo" : "Excluir"}
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

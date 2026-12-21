"use client";

import { startTransition, useActionState, useEffect, useMemo, useState } from "react";
import { salvarDiaria } from "@/actions/diarias";
import { FUNCOES, MOTIVOS, POSTOS_SUGERIDOS, motivoExigeAtestado, motivoExigeAusente } from "@/domain/catalog";
import { DataBR } from "./DataBR";
import { apenasDigitos, cpfValido, formatarCpf } from "@/domain/cpf";
import { enumerarDias, formatarDataBR } from "@/domain/dates";
import type { Conflito, TipoConflito } from "@/domain/duplicates";
import { estadoInicial } from "@/domain/formulario";
import { calcularTotal, formatarBRL, parseReais } from "@/domain/money";
import type { Papel } from "@/domain/permissions";

export type ValoresIniciais = {
  id?: string;
  dataInicial: string;
  dataFinal: string;
  valorDia: string;
  ajustarTotal: boolean;
  total: string;
  totalJustificativa: string;
  solicitanteId: string;
  posto: string;
  motivo: string;
  nomeAusente: string;
  funcao: string;
  nomeDiarista: string;
  cpf: string;
  banco: string;
  chavePix: string;
  observacao: string;
  overrideJustificativa: string;
  anexosExistentes: number;
};

const vazio: ValoresIniciais = {
  dataInicial: "",
  dataFinal: "",
  valorDia: "",
  ajustarTotal: false,
  total: "",
  totalJustificativa: "",
  solicitanteId: "",
  posto: "",
  motivo: "Cobertura de folga",
  nomeAusente: "",
  funcao: "Técnico de Enfermagem",
  nomeDiarista: "",
  cpf: "",
  banco: "",
  chavePix: "",
  observacao: "",
  overrideJustificativa: "",
  anexosExistentes: 0,
};

export function DiariaForm({
  iniciais,
  supervisores,
  usuario,
  titulo,
  descricao,
}: {
  iniciais?: Partial<ValoresIniciais>;
  supervisores: { id: string; nome: string }[];
  usuario: { id: string; papel: Papel; nome: string };
  titulo: string;
  descricao: string;
}) {
  const base = { ...vazio, ...iniciais };
  const [estado, acao, pendente] = useActionState(salvarDiaria, estadoInicial);
  const [dataInicial, setDataInicial] = useState(base.dataInicial);
  const [dataFinal, setDataFinal] = useState(base.dataFinal);
  const [valorDia, setValorDia] = useState(base.valorDia);
  const [ajustar, setAjustar] = useState(base.ajustarTotal);
  const [total, setTotal] = useState(base.total);
  const [solicitanteId, setSolicitanteId] = useState(base.solicitanteId || (usuario.papel === "SUPERVISOR" ? usuario.id : ""));
  const [posto, setPosto] = useState(base.posto);
  const [motivo, setMotivo] = useState(base.motivo);
  const [nomeAusente, setNomeAusente] = useState(base.nomeAusente);
  const [funcao, setFuncao] = useState(base.funcao);
  const [nomeDiarista, setNomeDiarista] = useState(base.nomeDiarista);
  const [cpf, setCpf] = useState(base.cpf);
  const [banco, setBanco] = useState(base.banco);
  const [chavePix, setChavePix] = useState(base.chavePix);
  const [aoVivo, setAoVivo] = useState<{ exatos: Conflito[]; alertas: Conflito[] }>({ exatos: [], alertas: [] });
  const [avisoPessoa, setAvisoPessoa] = useState("");

  const periodo = dataInicial && dataFinal ? enumerarDias(dataInicial, dataFinal) : null;
  const quantidade = periodo?.ok ? periodo.dias.length : 0;
  const valorCentavos = parseReais(valorDia);
  const totalCalculado = quantidade > 0 && valorCentavos ? calcularTotal(quantidade, valorCentavos) : 0;
  const totalAjustado = parseReais(total);
  const totalExibido = ajustar && totalAjustado ? totalAjustado : totalCalculado;
  const exigeAtestado = motivoExigeAtestado(motivo);
  const exigeAusente = motivoExigeAusente(motivo);
  const conflitos = useMemo(
    () => deduplicar([...aoVivo.exatos, ...aoVivo.alertas, ...estado.conflitos]),
    [aoVivo, estado.conflitos],
  );
  const grupos = agrupar(conflitos);
  const temExato = grupos.some((grupo) => grupo.tipo === "EXATO");
  const erros = estado.erros;

  useEffect(() => {
    if (!cpfValido(cpf) || apenasDigitos(cpf) === apenasDigitos(base.cpf)) return;
    const controle = new AbortController();
    fetch(`/api/pessoas?cpf=${apenasDigitos(cpf)}`, { signal: controle.signal })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((dados: { pessoa?: { nome: string; banco: string; chavePix: string } | null } | null) => {
        if (!dados?.pessoa) {
          setAvisoPessoa("");
          return;
        }
        setNomeDiarista(dados.pessoa.nome);
        setBanco(dados.pessoa.banco);
        setChavePix(dados.pessoa.chavePix);
        setAvisoPessoa("Cadastro encontrado. Confira banco e Pix antes de salvar.");
      })
      .catch(() => undefined);
    return () => controle.abort();
  }, [cpf, base.cpf]);

  const consultaDuplicidade = Boolean(cpfValido(cpf) && posto.trim().length >= 2 && dataInicial && dataFinal);

  useEffect(() => {
    if (!consultaDuplicidade) return;
    const controle = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/diarias/duplicidade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controle.signal,
        body: JSON.stringify({ cpf, posto, dataInicial, dataFinal, excludeId: base.id }),
      })
        .then((resposta) => (resposta.ok ? resposta.json() : { exatos: [], alertas: [] }))
        .then((dados: { exatos: Conflito[]; alertas: Conflito[] }) => setAoVivo(dados))
        .catch(() => undefined);
    }, 280);
    return () => {
      controle.abort();
      clearTimeout(timer);
    };
  }, [consultaDuplicidade, cpf, posto, dataInicial, dataFinal, base.id]);

  return (
    <form
      data-testid="form-diaria"
      className="space-y-5"
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = new FormData(evento.currentTarget);
        startTransition(() => {
          acao(dados);
        });
      }}
    >
      {base.id ? <input type="hidden" name="id" value={base.id} /> : null}
      <header>
        <h1 className="font-display text-4xl">{titulo}</h1>
        <p className="mt-2 max-w-2xl text-muted">{descricao}</p>
        <p className="mt-2 text-sm text-muted">Campos com * são obrigatórios. A quantidade segue os dias do período, inclusive.</p>
      </header>

      {erros.formulario ? (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {erros.formulario}
        </p>
      ) : null}
      {erros.atestado && exigeAtestado ? (
        <p role="alert" data-testid="erro-atestado" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {erros.atestado}
        </p>
      ) : null}
      {erros.duplicidade ? (
        <p role="alert" data-testid="bloqueio-duplicidade" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {erros.duplicidade}
        </p>
      ) : null}

      <section className="card p-4 sm:p-6">
        <h2 className="font-display text-2xl">Período e valores</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo nome="dataInicial" rotulo="Data inicial" erro={erros.dataInicial} obrigatorio>
            <DataBR name="dataInicial" iso={dataInicial} onIso={setDataInicial} obrigatorio teste="data-inicial" />
          </Campo>
          <Campo nome="dataFinal" rotulo="Data final" erro={erros.dataFinal} obrigatorio>
            <DataBR name="dataFinal" iso={dataFinal} onIso={setDataFinal} obrigatorio teste="data-final" />
          </Campo>
          <div>
            <span className="rotulo">Quantidade (dias)</span>
            <p className="campo bg-paper" data-testid="quantidade">
              {quantidade > 0 ? `${quantidade} ${quantidade === 1 ? "dia" : "dias"}` : "Informe o período"}
            </p>
          </div>
          <Campo nome="valorDia" rotulo="Valor do dia" erro={erros.valorDia} obrigatorio>
            <input
              className="campo"
              name="valorDia"
              inputMode="decimal"
              placeholder="180,00"
              value={valorDia}
              onChange={(e) => setValorDia(e.target.value)}
              required
              data-testid="valor-dia"
            />
          </Campo>
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input
            className="mt-1"
            type="checkbox"
            name="ajustarTotal"
            checked={ajustar}
            onChange={(e) => {
              setAjustar(e.target.checked);
              if (e.target.checked && !total && totalCalculado) setTotal(centavosParaTexto(totalCalculado));
            }}
          />
          <span>O total informado difere do cálculo (quantidade × valor do dia). Exige justificativa.</span>
        </label>
        {ajustar ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo nome="total" rotulo="Total ajustado" erro={erros.total} obrigatorio>
              <input className="campo" name="total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
            </Campo>
            <Campo nome="totalJustificativa" rotulo="Justificativa do total" erro={erros.totalJustificativa} obrigatorio>
              <input className="campo" name="totalJustificativa" defaultValue={base.totalJustificativa} />
            </Campo>
          </div>
        ) : null}
      </section>

      <section className="card p-4 sm:p-6">
        <h2 className="font-display text-2xl">Solicitação</h2>
        <p className="mt-2 text-sm text-muted">Solicitado por é o supervisor que pediu a diária no grupo de WhatsApp.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo nome="solicitanteId" rotulo="Solicitado por" erro={erros.solicitanteId} obrigatorio>
            {usuario.papel === "SUPERVISOR" ? (
              <>
                <input type="hidden" name="solicitanteId" value={usuario.id} />
                <p className="campo bg-paper">{usuario.nome}</p>
              </>
            ) : (
              <select className="select" name="solicitanteId" required value={solicitanteId} onChange={(e) => setSolicitanteId(e.target.value)}>
                <option value="">Selecione o supervisor</option>
                {supervisores.map((supervisor) => (
                  <option key={supervisor.id} value={supervisor.id}>
                    {supervisor.nome}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo nome="posto" rotulo="Posto" erro={erros.posto} obrigatorio>
            <input className="campo" name="posto" list="postos" required value={posto} onChange={(e) => setPosto(e.target.value)} data-testid="posto" />
            <datalist id="postos">
              {POSTOS_SUGERIDOS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </Campo>
          <Campo nome="motivo" rotulo="Motivo" erro={erros.motivo} obrigatorio>
            <select className="select" name="motivo" required value={motivo} onChange={(e) => setMotivo(e.target.value)} data-testid="motivo">
              {MOTIVOS.map((item) => (
                <option key={item.valor} value={item.valor}>
                  {item.valor}
                </option>
              ))}
            </select>
          </Campo>
          <Campo nome="funcao" rotulo="Função" erro={erros.funcao} obrigatorio>
            <input className="campo" name="funcao" list="funcoes" required value={funcao} onChange={(e) => setFuncao(e.target.value)} />
            <datalist id="funcoes">
              {FUNCOES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </Campo>
          <Campo nome="nomeAusente" rotulo="Funcionário ausente" erro={erros.nomeAusente} obrigatorio={exigeAusente}>
            <input className="campo" name="nomeAusente" value={nomeAusente} onChange={(e) => setNomeAusente(e.target.value)} placeholder="Se a diária cobre alguém" />
          </Campo>
        </div>
      </section>

      <section className="card p-4 sm:p-6">
        <h2 className="font-display text-2xl">Diarista e pagamento</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo nome="nomeDiarista" rotulo="Nome do diarista" erro={erros.nomeDiarista} obrigatorio>
            <input className="campo" name="nomeDiarista" required value={nomeDiarista} onChange={(e) => setNomeDiarista(e.target.value)} data-testid="nome-diarista" />
          </Campo>
          <Campo nome="cpf" rotulo="CPF" erro={erros.cpf} obrigatorio>
            <input
              className="campo"
              name="cpf"
              inputMode="numeric"
              required
              value={cpf}
              onChange={(evento) => {
              const digitos = apenasDigitos(evento.target.value).slice(0, 11);
              setCpf(digitos.length === 11 ? formatarCpf(digitos) : digitos);
            }}
              placeholder="000.000.000-00"
              data-testid="cpf"
            />
          </Campo>
          <Campo nome="banco" rotulo="Banco" erro={erros.banco} obrigatorio>
            <input className="campo" name="banco" required value={banco} onChange={(e) => setBanco(e.target.value)} />
          </Campo>
          <Campo nome="chavePix" rotulo="Chave Pix" erro={erros.chavePix} obrigatorio>
            <input className="campo" name="chavePix" required value={chavePix} onChange={(e) => setChavePix(e.target.value)} data-testid="pix" />
          </Campo>
        </div>
        {avisoPessoa ? <p className="mt-3 text-sm text-pine">{avisoPessoa}</p> : null}
        <label className="mt-4 block">
          <span className="rotulo">Observação</span>
          <textarea className="textarea" name="observacao" defaultValue={base.observacao} maxLength={500} />
          {erros.observacao ? <span className="erro-campo">{erros.observacao}</span> : null}
        </label>
      </section>

      {exigeAtestado ? (
        <section className="card border-terra/40 p-4 sm:p-6" data-testid="bloco-atestado">
          <h2 className="font-display text-2xl">Atestado</h2>
          <p className="mt-2 text-sm text-muted">
            Para cobertura de atestado ou falta por atestado, a foto ou o PDF é obrigatório. Sem o arquivo, o lançamento não é salvo.
          </p>
          {base.anexosExistentes > 0 ? (
            <p className="mt-2 text-sm text-pine">Este lançamento já tem {base.anexosExistentes} anexo(s). Envie outro só se precisar complementar.</p>
          ) : null}
          <label className="mt-4 block">
            <span className="rotulo obrigatorio">Foto ou PDF</span>
            <input className="campo" type="file" name="atestado" accept="image/jpeg,image/png,image/webp,application/pdf" data-testid="campo-atestado" />
          </label>
        </section>
      ) : null}

      {grupos.length > 0 ? (
        <section className="space-y-3" data-testid="alerta-duplicidade" role="alert">
          {grupos.map((grupo) => (
            <div
              key={`${grupo.tipo}-${grupo.diariaId}`}
              className={`rounded-2xl px-4 py-3 text-sm ${grupo.tipo === "EXATO" ? "bg-danger-soft text-danger" : "bg-gold-soft text-gold"}`}
            >
              <p className="font-bold">{textoGrupo(grupo)}</p>
              <a className="mt-1 inline-block underline" href={`/diarias/${grupo.diariaId}`}>
                Ver lançamento existente
              </a>
            </div>
          ))}
          {temExato && usuario.papel === "DP" ? (
            <label className="block">
              <span className="rotulo obrigatorio">Justificativa para autorizar a duplicidade exata</span>
              <textarea className="textarea" name="overrideJustificativa" defaultValue={base.overrideJustificativa} data-testid="override" />
              {erros.overrideJustificativa ? <span className="erro-campo">{erros.overrideJustificativa}</span> : null}
              <span className="mt-1 block text-xs text-muted">A autorização fica no histórico, com o seu nome.</span>
            </label>
          ) : null}
          {temExato && usuario.papel !== "DP" ? (
            <p className="text-sm text-danger">O Departamento Pessoal precisa autorizar esta exceção. O salvamento será bloqueado.</p>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-col gap-3 rounded-3xl border border-line bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          Total do lançamento{" "}
          <strong className="font-display text-2xl" data-testid="total">
            {totalExibido ? formatarBRL(totalExibido) : "R$ 0,00"}
          </strong>
        </p>
        <button className="btn btn-primary" type="submit" disabled={pendente} data-testid="btn-salvar">
          {pendente ? "Salvando..." : "Salvar lançamento"}
        </button>
      </div>
    </form>
  );
}

function Campo({
  nome,
  rotulo,
  erro,
  obrigatorio,
  children,
}: {
  nome: string;
  rotulo: string;
  erro?: string;
  obrigatorio?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block" htmlFor={nome}>
      <span className={`rotulo ${obrigatorio ? "obrigatorio" : ""}`}>{rotulo}</span>
      {children}
      {erro ? <span className="erro-campo">{erro}</span> : null}
    </label>
  );
}

function centavosParaTexto(centavos: number) {
  return `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, "0")}`;
}

function deduplicar(conflitos: Conflito[]) {
  const vistos = new Set<string>();
  return conflitos.filter((conflito) => {
    const chave = `${conflito.tipo}:${conflito.diariaId}:${conflito.data}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

function agrupar(conflitos: Conflito[]) {
  const mapa = new Map<string, { tipo: TipoConflito; diariaId: string; pessoaNome: string; posto: string; periodo: string; datas: string[] }>();
  for (const conflito of conflitos) {
    const chave = `${conflito.tipo}:${conflito.diariaId}`;
    const atual = mapa.get(chave);
    if (atual) atual.datas.push(conflito.data);
    else {
      mapa.set(chave, {
        tipo: conflito.tipo,
        diariaId: conflito.diariaId,
        pessoaNome: conflito.pessoaNome,
        posto: conflito.posto,
        periodo: conflito.periodo,
        datas: [conflito.data],
      });
    }
  }
  return [...mapa.values()];
}

function textoGrupo(grupo: { tipo: TipoConflito; pessoaNome: string; posto: string; periodo: string; datas: string[] }) {
  const dias = [...new Set(grupo.datas)].sort().map(formatarDataBR).join(", ");
  const referencia = grupo.periodo && grupo.periodo !== dias ? ` Lançamento de ${grupo.periodo}.` : "";
  if (grupo.tipo === "EXATO") return `Duplicidade exata: ${grupo.pessoaNome} já cobre o posto ${grupo.posto} em ${dias}.${referencia}`;
  if (grupo.tipo === "MESMA_PESSOA_OUTRO_POSTO") return `${grupo.pessoaNome} também está no posto ${grupo.posto} em ${dias}.${referencia}`;
  return `O posto ${grupo.posto} já está coberto por ${grupo.pessoaNome} em ${dias}.${referencia}`;
}

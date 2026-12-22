"use client";

import React, { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import imageCompression from "browser-image-compression";
import { supabase } from "@/lib/supabase";
import {
  FileText,
  DollarSign,
  Plus,
  UploadCloud,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Building2,
  User,
  Users,
  Copy,
  MapPin,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  Banknote,
  QrCode,
  ArrowRight,
  Pencil,
  Clock,
  AlertTriangle,
  Trash2,
  Search,
  ArrowDownLeft,
} from "lucide-react";

type UrgenciaNivel = "urgente" | "media" | "nao_urgente";
type TipoPagador = "juridica" | "fisica";
type FormaPagamento = "pix" | "credito" | "debito" | "dinheiro";

interface PagamentoRecebido {
  id: string;
  db_id: string;
  created_at?: string;
  empresaRecebedora: string;
  tipoPagador: TipoPagador;
  pagadorNome?: string;
  pagadorCpf?: string;
  pagadorCnpj?: string;
  formaPagamento: FormaPagamento;
  pagadora: string;
  empresasList: string[];
  qtdColaboradores: number;
  valor: number;
  statusIPA: "Enviado" | "Rascunho" | "Aguardando NF" | "Concluído";
  statusFinanceiro: "Pendente" | "Recebido" | "Cancelado";
  urgencia: UrgenciaNivel;
  data: string;
  data_atendimento?: string;
  cidade: string;
  estado: string;
  colaboradoresList: string[];
  comprovante_url?: string;
  comprovante_size?: string;
  nota_fiscal_url?: string;
  nota_fiscal_size?: string;
  solicitado_por_nome?: string;
  observacao?: string;
  lancado: boolean;
  lancado_por_nome?: string;
  lancado_em?: string;
}

interface EmpresaOption {
  id: string;
  nome: string;
  estado?: string;
  cidade?: string;
}

interface PagamentosRecebidosTabProps {
  session: any;
  userRole: "ipa" | "financeiro" | "empresa" | null;
  userName: string;
  empresas: EmpresaOption[];
  onEmpresaCadastrada: (novaEmpresa: EmpresaOption) => void;
}

const ITEMS_PER_PAGE = 15;
const EMPRESA_RECEBEDORA_FIXA = "ECOCLINIC";

const FORMAS_PAGAMENTO: { id: FormaPagamento; label: string }[] = [
  { id: "pix", label: "PIX" },
  { id: "credito", label: "Crédito" },
  { id: "debito", label: "Débito" },
  { id: "dinheiro", label: "Dinheiro" },
];

function formatCnpjMask(val: string): string {
  const digits = val.replace(/\D/g, "").slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function formatFormaPagamento(forma?: string): string {
  switch (forma) {
    case "credito":
      return "Crédito";
    case "debito":
      return "Débito";
    case "dinheiro":
      return "Dinheiro";
    case "pix":
    default:
      return "PIX";
  }
}

function FormaPagamentoBadge({ forma }: { forma?: FormaPagamento }) {
  const f = forma || "pix";
  const label = formatFormaPagamento(f);
  const icon =
    f === "pix" ? (
      <QrCode size={11} />
    ) : f === "dinheiro" ? (
      <Banknote size={11} />
    ) : (
      <CreditCard size={11} />
    );

  const style =
    f === "pix"
      ? "bg-[#10B981]/10 border-[#10B981]/25 text-[#34D399]"
      : f === "credito"
      ? "bg-[#3B82F6]/10 border-[#3B82F6]/25 text-[#60A5FA]"
      : f === "debito"
      ? "bg-[#06B6D4]/10 border-[#06B6D4]/25 text-[#22D3EE]"
      : "bg-[#F59E0B]/10 border-[#F59E0B]/25 text-[#FBBF24]";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border whitespace-nowrap ${style}`}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
}

function brl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function calcularUrgenciaPorData(dataAtendimento?: string | null): UrgenciaNivel {
  if (!dataAtendimento) return "nao_urgente";

  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  ).getTime();

  let dateStr = dataAtendimento.trim();
  let y = 0,
    m = 0,
    d = 0;

  if (dateStr.includes("/")) {
    const parts = dateStr.split("/");
    if (parts.length === 3) {
      d = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      y = parseInt(parts[2], 10);
    }
  } else {
    if (dateStr.includes("T")) dateStr = dateStr.split("T")[0];
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      y = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10) - 1;
      d = parseInt(parts[2], 10);
    }
  }

  if (!y || isNaN(m) || !d) return "nao_urgente";

  const targetMidnight = new Date(y, m, d).getTime();
  const diffDays = Math.round((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "urgente";
  if (diffDays <= 2) return "media";
  return "nao_urgente";
}

function StatusPill({
  label,
  variant,
}: {
  label: string;
  variant: "default" | "emerald" | "blue" | "red" | "muted";
}) {
  const styles: Record<typeof variant, string> = {
    default: "bg-[#111] border-[#1a1a1a] text-[#777]",
    emerald: "bg-[#10B981]/10 border-[#10B981]/25 text-[#34D399]",
    blue: "bg-[#3B82F6]/10 border-[#3B82F6]/20 text-[#3B82F6]",
    red: "bg-[#EF4444]/10 border-[#EF4444]/20 text-[#EF4444]",
    muted: "bg-[#111] border-[#1a1a1a] text-[#555]",
  };

  const dotStyles: Record<typeof variant, string> = {
    default: "bg-[#555]",
    emerald: "bg-[#10B981]",
    blue: "bg-[#3B82F6]",
    red: "bg-[#EF4444]",
    muted: "bg-[#444]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-medium border whitespace-nowrap ${styles[variant]}`}
    >
      <span className={`w-1 h-1 sm:w-[5px] sm:h-[5px] rounded-full shrink-0 ${dotStyles[variant]}`} />
      <span>{label}</span>
    </span>
  );
}

function DataCell({
  createdAt,
  fallbackData,
  compact = false,
}: {
  createdAt?: string;
  fallbackData: string;
  compact?: boolean;
}) {
  let datePart = fallbackData;
  let timePart = "";

  if (createdAt) {
    const dt = new Date(createdAt);
    if (!isNaN(dt.getTime())) {
      datePart = dt.toLocaleDateString("pt-BR");
      timePart = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }
  } else if (fallbackData.includes(" às ")) {
    const [d, t] = fallbackData.split(" às ").map((x) => x.trim());
    datePart = d;
    timePart = t || "";
  }

  if (compact) {
    return (
      <span className="text-[9px] text-[#666] tabular-nums whitespace-nowrap">
        {datePart}
        {timePart ? ` às ${timePart}` : ""}
      </span>
    );
  }

  return (
    <div className="whitespace-nowrap tabular-nums text-[11px]">
      <span className="text-[#aaa] font-medium">{datePart}</span>
      {timePart && <span className="text-[#666] ml-1">às {timePart}</span>}
    </div>
  );
}

function PagadorResumo({
  item,
  compact = false,
}: {
  item: PagamentoRecebido;
  compact?: boolean;
}) {
  if (item.tipoPagador === "fisica") {
    return (
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#1a1a1a] border border-[#2a2a2a] text-[#bbb] shrink-0">
          PF
        </span>
        <span className={compact ? "truncate" : "leading-snug"}>
          {item.pagadorNome || item.pagadora}
        </span>
      </div>
    );
  }

  const list = item.empresasList && item.empresasList.length > 0 ? item.empresasList : [item.pagadora];
  if (list.length <= 1) {
    return <span className={compact ? "truncate" : "leading-snug"}>{list[0] || item.pagadora}</span>;
  }

  if (compact) {
    return (
      <span className="truncate" title={list.join(" • ")}>
        {list.join(" • ")}
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 leading-snug" title={list.join(" • ")}>
      {list.map((emp, i) => (
        <span key={i}>{emp}</span>
      ))}
    </div>
  );
}

function MetaRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 sm:gap-2.5 text-[10px] sm:text-[11px]">
      <span className="text-[#444] shrink-0">{icon}</span>
      <span className="text-[#555] w-24 sm:w-28 shrink-0">{label}</span>
      <span className="text-[#ccc] font-medium text-right flex-1 truncate">{value}</span>
    </div>
  );
}

export default function PagamentosRecebidosTab({
  session,
  userRole,
  userName,
  empresas,
  onEmpresaCadastrada,
}: PagamentosRecebidosTabProps) {
  const [recebimentos, setRecebimentos] = useState<PagamentoRecebido[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rightPanel, setRightPanel] = useState<"none" | "nova" | "detalhes" | "editar">("none");
  const [mobileViewMode, setMobileViewMode] = useState<"table" | "cards">("cards");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filters & pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [empresaFilter, setEmpresaFilter] = useState<string>("all");
  const [formaFilter, setFormaFilter] = useState<"all" | FormaPagamento>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "Pendente" | "Recebido">("all");
  const [lancadoFilter, setLancadoFilter] = useState<"all" | "nao_lancado" | "lancado">("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Form state
  const [formTipoPagador, setFormTipoPagador] = useState<TipoPagador>("juridica");
  const [formPagadorNome, setFormPagadorNome] = useState("");
  const [formPagadorCpf, setFormPagadorCpf] = useState("");
  const [formPagadorCnpj, setFormPagadorCnpj] = useState("");
  const [formFormaPagamento, setFormFormaPagamento] = useState<FormaPagamento>("pix");
  const [formStatusFinanceiro, setFormStatusFinanceiro] = useState<"Recebido" | "Pendente">("Recebido");
  const [formEstado, setFormEstado] = useState("RN");
  const [formCidade, setFormCidade] = useState("Mossoró");
  const [formPagadoras, setFormPagadoras] = useState<string[]>([]);
  const [formColabInput, setFormColabInput] = useState("");
  const [formColabs, setFormColabs] = useState<string[]>([]);
  const [formValor, setFormValor] = useState("R$ 0,00");
  const [formDataAtendimento, setFormDataAtendimento] = useState("");
  const [formObservacao, setFormObservacao] = useState("");
  const [formComprovanteFile, setFormComprovanteFile] = useState<File | null>(null);

  // Details & uploads
  const [copiedId, setCopiedId] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const [uploadedFileSize, setUploadedFileSize] = useState<string | null>(null);
  const [uploadedNF, setUploadedNF] = useState<string | null>(null);
  const [uploadedNFSize, setUploadedNFSize] = useState<string | null>(null);

  // Delete & Cadastro modals
  const [itemParaExcluir, setItemParaExcluir] = useState<PagamentoRecebido | null>(null);
  const [isSubmittingDelete, setIsSubmittingDelete] = useState(false);
  const [showCadastroEmpresa, setShowCadastroEmpresa] = useState(false);

  const fetchRecebimentos = useCallback(async () => {
    const { data, error } = await supabase
      .from("pagamentos_recebidos")
      .select(`
        *,
        empresas_clientes (nome),
        pagamento_recebido_empresas (
          created_at,
          empresa_cliente_id,
          empresas_clientes (id, nome)
        ),
        colaboradores_pagamento_recebido (nome)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      if (
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message?.includes("pagamentos_recebidos")
      ) {
        setTableMissing(true);
      }
      console.warn("Aviso ao carregar pagamentos_recebidos:", error.message);
      return;
    }

    setTableMissing(false);
    if (data) {
      const formatted: PagamentoRecebido[] = data.map((s: any) => {
        const tipoPagador: TipoPagador = s.tipo_pagador === "fisica" ? "fisica" : "juridica";
        const relEmpresas = Array.isArray(s.pagamento_recebido_empresas)
          ? [...s.pagamento_recebido_empresas]
              .sort(
                (a: any, b: any) =>
                  new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
              )
              .map((se: any) => se.empresas_clientes?.nome)
              .filter(Boolean)
          : [];
        const primaryEmpresa = s.empresas_clientes?.nome ? [s.empresas_clientes.nome] : [];
        const empresasList: string[] =
          tipoPagador === "fisica"
            ? []
            : Array.from(
                new Set(relEmpresas.length > 0 ? [...primaryEmpresa, ...relEmpresas] : primaryEmpresa)
              );

        const pagadoraLabel =
          tipoPagador === "fisica"
            ? s.pagador_nome || "Pessoa Física"
            : empresasList.length > 0
            ? empresasList.join(", ")
            : "Desconhecida";

        return {
          id: `#R${String(s.visual_id).padStart(4, "0")}`,
          db_id: s.id,
          created_at: s.created_at,
          empresaRecebedora: s.empresa_recebedora || EMPRESA_RECEBEDORA_FIXA,
          tipoPagador,
          pagadorNome: s.pagador_nome || undefined,
          pagadorCpf: s.pagador_cpf || undefined,
          pagadorCnpj: s.pagador_cnpj || undefined,
          formaPagamento: (s.forma_pagamento as FormaPagamento) || "pix",
          pagadora: pagadoraLabel,
          empresasList,
          qtdColaboradores: s.qtd_colaboradores || 0,
          valor: Number(s.valor),
          statusIPA: s.status_ipa,
          statusFinanceiro: s.status_financeiro,
          urgencia: calcularUrgenciaPorData(s.data_atendimento),
          data:
            new Date(s.created_at).toLocaleDateString("pt-BR") +
            " às " +
            new Date(s.created_at).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          data_atendimento: s.data_atendimento
            ? new Date(s.data_atendimento).toLocaleDateString("pt-BR", { timeZone: "UTC" })
            : undefined,
          cidade: s.cidade || "",
          estado: s.estado || "",
          colaboradoresList:
            s.colaboradores_pagamento_recebido?.map((c: any) => c.nome) || [],
          comprovante_url: s.comprovante_url,
          comprovante_size: s.comprovante_size,
          nota_fiscal_url: s.nota_fiscal_url,
          nota_fiscal_size: s.nota_fiscal_size,
          solicitado_por_nome: s.solicitado_por_nome,
          observacao: s.observacao,
          lancado: Boolean(s.lancado),
          lancado_por_nome: s.lancado_por_nome || undefined,
          lancado_em: s.lancado_em || undefined,
        };
      });
      setRecebimentos(formatted);
    }
  }, []);

  useEffect(() => {
    fetchRecebimentos();
  }, [fetchRecebimentos]);

  // Options for company filter
  const empresasFiltroOptions = useMemo(() => {
    const names = new Set<string>();
    empresas.forEach((e) => {
      if (e?.nome) names.add(e.nome);
    });
    recebimentos.forEach((r) => {
      if (r.tipoPagador === "juridica") {
        if (r.empresasList.length > 0) {
          r.empresasList.forEach((n) => {
            if (n && n !== "Desconhecida") names.add(n);
          });
        } else if (r.pagadora && r.pagadora !== "Desconhecida") {
          names.add(r.pagadora);
        }
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [empresas, recebimentos]);

  const hasActiveFilter =
    searchQuery.trim() !== "" ||
    empresaFilter !== "all" ||
    formaFilter !== "all" ||
    statusFilter !== "all" ||
    lancadoFilter !== "all";

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setEmpresaFilter("all");
    setFormaFilter("all");
    setStatusFilter("all");
    setLancadoFilter("all");
    setCurrentPage(1);
  }, []);

  const filteredRecebimentos = useMemo(() => {
    const normalize = (v?: string | null) =>
      (v || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const query = normalize(searchQuery);

    return recebimentos.filter((r) => {
      if (statusFilter === "Pendente" && (r.statusFinanceiro !== "Pendente" || r.statusIPA === "Rascunho")) {
        return false;
      }
      if (statusFilter === "Recebido" && r.statusFinanceiro !== "Recebido") {
        return false;
      }

      if (lancadoFilter === "lancado" && !r.lancado) {
        return false;
      }
      if (lancadoFilter === "nao_lancado" && r.lancado) {
        return false;
      }

      if (formaFilter !== "all" && r.formaPagamento !== formaFilter) {
        return false;
      }

      if (empresaFilter === "__PF__") {
        if (r.tipoPagador !== "fisica") return false;
      } else if (empresaFilter !== "all") {
        const matchesEmp =
          r.empresasList.some((emp) => emp === empresaFilter) || r.pagadora === empresaFilter;
        if (!matchesEmp) return false;
      }

      if (query) {
        const matchesId = normalize(r.id).includes(query);
        const matchesPagadora =
          normalize(r.pagadora).includes(query) ||
          normalize(r.pagadorNome).includes(query) ||
          normalize(r.pagadorCpf).includes(query) ||
          normalize(r.pagadorCnpj).includes(query) ||
          r.empresasList.some((emp) => normalize(emp).includes(query));
        const matchesColab = r.colaboradoresList.some((c) => normalize(c).includes(query));
        const matchesObs = normalize(r.observacao).includes(query);
        const matchesForma = normalize(formatFormaPagamento(r.formaPagamento)).includes(query);
        const matchesData = normalize(r.data).includes(query) || normalize(r.data_atendimento).includes(query);

        if (
          !matchesId &&
          !matchesPagadora &&
          !matchesColab &&
          !matchesObs &&
          !matchesForma &&
          !matchesData
        ) {
          return false;
        }
      }

      return true;
    });
  }, [recebimentos, statusFilter, lancadoFilter, formaFilter, empresaFilter, searchQuery]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRecebimentos.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecebimentos = useMemo(
    () =>
      filteredRecebimentos.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
      ),
    [filteredRecebimentos, safePage]
  );

  // Independent Stats
  const totalCount = filteredRecebimentos.length;
  const totalPendentes = filteredRecebimentos.filter(
    (s) => s.statusFinanceiro === "Pendente" && s.statusIPA !== "Rascunho"
  ).length;
  const totalRecebidos = filteredRecebimentos.filter(
    (s) => s.statusFinanceiro === "Recebido"
  ).length;
  const valorTotal = filteredRecebimentos.reduce((sum, s) => sum + s.valor, 0);
  const valorRecebido = filteredRecebimentos
    .filter((s) => s.statusFinanceiro === "Recebido")
    .reduce((sum, s) => sum + s.valor, 0);
  const valorPendente = filteredRecebimentos
    .filter((s) => s.statusFinanceiro === "Pendente" && s.statusIPA !== "Rascunho")
    .reduce((sum, s) => sum + s.valor, 0);

  const selectedReq = recebimentos.find((r) => r.id === selectedId) ?? null;

  // Form helpers
  const addPagadora = useCallback((nome: string) => {
    const trimmed = nome.trim();
    if (!trimmed) return;
    setFormPagadoras((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
  }, []);

  const removePagadora = useCallback((nome: string) => {
    setFormPagadoras((prev) => prev.filter((item) => item !== nome));
  }, []);

  const addColab = useCallback(() => {
    if (formColabInput.trim()) {
      setFormColabs((prev) => [...prev, formColabInput.trim()]);
      setFormColabInput("");
    }
  }, [formColabInput]);

  const removeColab = useCallback((index: number) => {
    setFormColabs((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const resetForm = useCallback(() => {
    setFormTipoPagador("juridica");
    setFormPagadorNome("");
    setFormPagadorCpf("");
    setFormPagadorCnpj("");
    setFormFormaPagamento("pix");
    setFormStatusFinanceiro("Recebido");
    setFormPagadoras([]);
    setFormColabs([]);
    setFormColabInput("");
    setFormValor("R$ 0,00");
    setFormCidade("Mossoró");
    setFormEstado("RN");
    setFormDataAtendimento("");
    setFormObservacao("");
    setFormComprovanteFile(null);
  }, []);

  const openNovoRecebimento = useCallback(() => {
    setSelectedId(null);
    resetForm();
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;
    setFormDataAtendimento(todayStr);
    setRightPanel("nova");
  }, [resetForm]);

  const openDetalhes = useCallback(
    (id: string) => {
      setSelectedId(id);
      setRightPanel("detalhes");
      const current = recebimentos.find((r) => r.id === id);
      setUploadedFile(current?.comprovante_url || null);
      setUploadedFileSize(current?.comprovante_size || null);
      setUploadedNF(current?.nota_fiscal_url || null);
      setUploadedNFSize(current?.nota_fiscal_size || null);
    },
    [recebimentos]
  );

  const closePanel = useCallback(() => {
    setRightPanel("none");
    setSelectedId(null);
    resetForm();
    setUploadedFile(null);
    setUploadedFileSize(null);
    setUploadedNF(null);
    setUploadedNFSize(null);
  }, [resetForm]);

  const handleEdit = useCallback(
    (id: string) => {
      const current = recebimentos.find((r) => r.id === id);
      if (!current) return;

      setSelectedId(id);
      setFormTipoPagador(current.tipoPagador);
      setFormPagadorNome(current.pagadorNome || (current.tipoPagador === "fisica" ? current.pagadora : ""));
      setFormPagadorCpf(current.pagadorCpf || "");
      setFormPagadorCnpj(current.pagadorCnpj || "");
      setFormFormaPagamento(current.formaPagamento || "pix");
      setFormStatusFinanceiro(current.statusFinanceiro === "Pendente" ? "Pendente" : "Recebido");
      setFormPagadoras(
        current.tipoPagador === "juridica"
          ? current.empresasList.length > 0
            ? current.empresasList
            : current.pagadora && current.pagadora !== "Desconhecida"
            ? [current.pagadora]
            : []
          : []
      );
      setFormEstado(current.estado || "RN");
      setFormCidade(current.cidade || "Mossoró");
      setFormValor(brl(current.valor));
      setFormColabs(current.colaboradoresList);
      setFormObservacao(current.observacao || "");
      setFormComprovanteFile(null);

      let formattedDate = "";
      if (current.data_atendimento) {
        const parts = current.data_atendimento.split("/");
        if (parts.length === 3) {
          formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
        } else {
          formattedDate = current.data_atendimento;
        }
      }
      setFormDataAtendimento(formattedDate);
      setRightPanel("editar");
    },
    [recebimentos]
  );

  const uploadComprovanteToStorage = async (dbId: string, file: File) => {
    const safeName = file.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `recebidos/${dbId}/${Date.now()}_${safeName}`;
    let finalFile = file;
    if (file.type.startsWith("image/")) {
      finalFile = (await imageCompression(file, {
        maxSizeMB: 0.8,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
      })) as File;
    } else if (file.type === "application/pdf" && file.size > 5 * 1024 * 1024) {
      throw new Error("O arquivo PDF é maior que 5MB.");
    }
    const sizeKb = (finalFile.size / 1024).toFixed(0) + " KB";
    const { error, data } = await supabase.storage
      .from("comprovantes")
      .upload(filePath, finalFile, { upsert: true });
    if (error) throw error;
    return { path: data.path, size: sizeKb };
  };

  const handleOpenComprovante = useCallback(async (path: string) => {
    const { data, error } = await supabase.storage
      .from("comprovantes")
      .createSignedUrl(path, 300);
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      alert("Erro ao abrir comprovante: " + (error?.message || "Arquivo não encontrado"));
    }
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isSubmitting) return;

      let finalEmpresaId: string | null = null;
      let finalEmpresaIds: string[] = [];

      if (formTipoPagador === "juridica") {
        const empresasDb = formPagadoras
          .map((nome) => empresas.find((c) => c.nome === nome))
          .filter((c): c is EmpresaOption => Boolean(c));

        if (empresasDb.length === 0) {
          return alert("Adicione pelo menos uma empresa pagadora.");
        }
        finalEmpresaId = empresasDb[0].id;
        finalEmpresaIds = Array.from(new Set(empresasDb.map((emp) => emp.id)));
      } else {
        if (!formPagadorNome.trim()) {
          return alert("Informe o nome da Pessoa Física pagadora.");
        }
      }

      const valorNumerico = parseFloat(formValor.replace(/[^\d,]/g, "").replace(",", ".")) || 0;
      if (valorNumerico <= 0) {
        return alert("Por favor, informe o valor recebido.");
      }

      const finalColabs = [...formColabs];
      if (formColabInput.trim()) finalColabs.push(formColabInput.trim());

      setIsSubmitting(true);
      try {
        const finalEstado = formEstado && formEstado !== "Selecione" ? formEstado : "RN";
        const finalCidade = formCidade.trim() || "Mossoró";
        const statusIpaValue = formStatusFinanceiro === "Recebido" ? "Concluído" : "Enviado";

        if (rightPanel === "editar" && selectedId) {
          const current = recebimentos.find((r) => r.id === selectedId);
          if (current) {
            let compUrl = current.comprovante_url || null;
            let compSize = current.comprovante_size || null;
            if (formComprovanteFile) {
              const up = await uploadComprovanteToStorage(current.db_id, formComprovanteFile);
              compUrl = up.path;
              compSize = up.size;
            }

            const { error: updErr } = await supabase
              .from("pagamentos_recebidos")
              .update({
                empresa_recebedora: EMPRESA_RECEBEDORA_FIXA,
                tipo_pagador: formTipoPagador,
                empresa_pagadora_id: finalEmpresaId,
                pagador_nome: formTipoPagador === "fisica" ? formPagadorNome.trim() : null,
                pagador_cpf: formTipoPagador === "fisica" ? formPagadorCpf.trim() || null : null,
                ...(formTipoPagador === "fisica"
                  ? formPagadorCnpj.trim() || current.pagadorCnpj
                    ? { pagador_cnpj: formPagadorCnpj.trim() || null }
                    : {}
                  : current.pagadorCnpj
                  ? { pagador_cnpj: null }
                  : {}),
                forma_pagamento: formFormaPagamento,
                estado: finalEstado,
                cidade: finalCidade,
                qtd_colaboradores: finalColabs.length,
                valor: valorNumerico,
                status_financeiro: formStatusFinanceiro,
                status_ipa: statusIpaValue,
                data_atendimento: formDataAtendimento || null,
                observacao: formObservacao.trim() || null,
                comprovante_url: compUrl,
                comprovante_size: compSize,
                urgencia: calcularUrgenciaPorData(formDataAtendimento),
                updated_at: new Date().toISOString(),
              })
              .eq("id", current.db_id);

            if (updErr) throw updErr;

            await supabase
              .from("pagamento_recebido_empresas")
              .delete()
              .eq("pagamento_recebido_id", current.db_id);

            if (finalEmpresaIds.length > 0) {
              await supabase.from("pagamento_recebido_empresas").insert(
                finalEmpresaIds.map((empId) => ({
                  pagamento_recebido_id: current.db_id,
                  empresa_cliente_id: empId,
                }))
              );
            }

            await supabase
              .from("colaboradores_pagamento_recebido")
              .delete()
              .eq("pagamento_recebido_id", current.db_id);

            if (finalColabs.length > 0) {
              await supabase.from("colaboradores_pagamento_recebido").insert(
                finalColabs.map((nome) => ({
                  pagamento_recebido_id: current.db_id,
                  nome,
                }))
              );
            }
          }
        } else {
          const { data: novoRec, error: insErr } = await supabase
            .from("pagamentos_recebidos")
            .insert({
              empresa_recebedora: EMPRESA_RECEBEDORA_FIXA,
              tipo_pagador: formTipoPagador,
              empresa_pagadora_id: finalEmpresaId,
              pagador_nome: formTipoPagador === "fisica" ? formPagadorNome.trim() : null,
              pagador_cpf: formTipoPagador === "fisica" ? formPagadorCpf.trim() || null : null,
              ...(formTipoPagador === "fisica" && formPagadorCnpj.trim()
                ? { pagador_cnpj: formPagadorCnpj.trim() }
                : {}),
              forma_pagamento: formFormaPagamento,
              estado: finalEstado,
              cidade: finalCidade,
              qtd_colaboradores: finalColabs.length,
              valor: valorNumerico,
              status_ipa: statusIpaValue,
              status_financeiro: formStatusFinanceiro,
              data_atendimento: formDataAtendimento || null,
              observacao: formObservacao.trim() || null,
              solicitado_por_nome: userName,
              created_by: session?.user?.id || null,
              urgencia: calcularUrgenciaPorData(formDataAtendimento),
            })
            .select()
            .single();

          if (insErr) throw insErr;

          if (formComprovanteFile && novoRec?.id) {
            try {
              const up = await uploadComprovanteToStorage(novoRec.id, formComprovanteFile);
              const { error: compUpdErr } = await supabase
                .from("pagamentos_recebidos")
                .update({ comprovante_url: up.path, comprovante_size: up.size })
                .eq("id", novoRec.id);
              if (compUpdErr) throw compUpdErr;
            } catch (upErr: any) {
              alert(
                "Recebimento salvo, mas não foi possível enviar o comprovante ao Storage: " +
                  (upErr?.message || "Erro desconhecido")
              );
            }
          }

          if (finalEmpresaIds.length > 0) {
            await supabase.from("pagamento_recebido_empresas").insert(
              finalEmpresaIds.map((empId) => ({
                pagamento_recebido_id: novoRec.id,
                empresa_cliente_id: empId,
              }))
            );
          }

          if (finalColabs.length > 0) {
            await supabase.from("colaboradores_pagamento_recebido").insert(
              finalColabs.map((nome) => ({
                pagamento_recebido_id: novoRec.id,
                nome,
              }))
            );
          }
        }

        await fetchRecebimentos();
        alert(
          rightPanel === "editar"
            ? "Recebimento atualizado com sucesso!"
            : "Recebimento informado ao Financeiro com sucesso!"
        );
        closePanel();
      } catch (err: any) {
        const msg = err.message || "";
        if (msg.includes("pagador_cnpj")) {
          alert(
            "Execute o script INSTALL_SUPABASE_13_RECEBIMENTOS_CNPJ_PF.sql no SQL Editor do Supabase para habilitar o campo CNPJ em Pessoa Física."
          );
        } else if (
          msg.includes("tipo_pagador") ||
          msg.includes("forma_pagamento") ||
          msg.includes("pagador_nome") ||
          msg.includes("empresa_pagadora_id")
        ) {
          alert(
            "Execute o script INSTALL_SUPABASE_11_RECEBIMENTOS_PF.sql no SQL Editor do Supabase para habilitar Pessoa Física e Forma de Pagamento."
          );
        } else {
          alert("Erro ao salvar recebimento: " + msg);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      formTipoPagador,
      formPagadoras,
      formPagadorNome,
      formPagadorCpf,
      formPagadorCnpj,
      formFormaPagamento,
      formStatusFinanceiro,
      empresas,
      formValor,
      formColabs,
      formColabInput,
      formEstado,
      formCidade,
      formDataAtendimento,
      formObservacao,
      formComprovanteFile,
      rightPanel,
      selectedId,
      recebimentos,
      userName,
      session,
      fetchRecebimentos,
      closePanel,
    ]
  );

  const toggleRecebimento = useCallback(async () => {
    if (!selectedId) return;
    const current = recebimentos.find((r) => r.id === selectedId);
    if (!current) return;

    const novoStatusFin = current.statusFinanceiro === "Recebido" ? "Pendente" : "Recebido";
    const novoStatusIPA = novoStatusFin === "Recebido" ? "Concluído" : "Enviado";

    setRecebimentos((prev) =>
      prev.map((r) =>
        r.id === selectedId
          ? { ...r, statusFinanceiro: novoStatusFin, statusIPA: novoStatusIPA }
          : r
      )
    );

    const { error } = await supabase
      .from("pagamentos_recebidos")
      .update({
        status_financeiro: novoStatusFin,
        status_ipa: novoStatusIPA,
        updated_at: new Date().toISOString(),
      })
      .eq("id", current.db_id);

    if (error) {
      alert("Erro ao atualizar status de recebimento: " + error.message);
      await fetchRecebimentos();
    }
  }, [selectedId, recebimentos, fetchRecebimentos]);

  const toggleLancado = useCallback(
    async (item: PagamentoRecebido) => {
      if (userRole !== "financeiro") return;

      const novoLancado = !item.lancado;
      const agoraIso = novoLancado ? new Date().toISOString() : null;
      const quemLancou = novoLancado ? userName || "Financeiro" : null;

      setRecebimentos((prev) =>
        prev.map((r) =>
          r.id === item.id
            ? {
                ...r,
                lancado: novoLancado,
                lancado_por_nome: quemLancou || undefined,
                lancado_em: agoraIso || undefined,
              }
            : r
        )
      );

      const { error } = await supabase
        .from("pagamentos_recebidos")
        .update({
          lancado: novoLancado,
          lancado_por_nome: quemLancou,
          lancado_em: agoraIso,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.db_id);

      if (error) {
        const msg = error.message || "";
        if (msg.includes("lancado")) {
          alert(
            "Execute o script INSTALL_SUPABASE_12_RECEBIMENTOS_LANCADO.sql no SQL Editor do Supabase para habilitar a marcação Lançado / Não Lançado."
          );
        } else {
          alert("Erro ao atualizar marcação de lançamento: " + msg);
        }
        await fetchRecebimentos();
      }
    },
    [userRole, userName, fetchRecebimentos]
  );

  const handleSaveDetalhes = useCallback(async () => {
    if (!selectedId) return;
    const current = recebimentos.find((r) => r.id === selectedId);
    if (!current) return;

    const updateData: any = {};
    if (uploadedFile !== (current.comprovante_url || null)) {
      updateData.comprovante_url = uploadedFile;
      updateData.comprovante_size = uploadedFileSize;
    }
    if (uploadedNF !== (current.nota_fiscal_url || null)) {
      updateData.nota_fiscal_url = uploadedNF;
      updateData.nota_fiscal_size = uploadedNFSize;
      if (uploadedNF) updateData.status_ipa = "Concluído";
    }

    if (Object.keys(updateData).length > 0) {
      updateData.updated_at = new Date().toISOString();
      const { error } = await supabase
        .from("pagamentos_recebidos")
        .update(updateData)
        .eq("id", current.db_id);
      if (error) {
        alert("Erro ao salvar anexos: " + error.message);
        return;
      }
    }

    alert("Alterações salvas com sucesso!");
    closePanel();
    await fetchRecebimentos();
  }, [
    selectedId,
    recebimentos,
    uploadedFile,
    uploadedFileSize,
    uploadedNF,
    uploadedNFSize,
    closePanel,
    fetchRecebimentos,
  ]);

  const handleConfirmarExclusao = useCallback(async () => {
    if (!itemParaExcluir) return;
    if (userRole !== "ipa") {
      return alert("Apenas usuários com perfil IPA podem excluir lançamentos.");
    }

    setIsSubmittingDelete(true);
    try {
      const filesToRemove: string[] = [];
      if (itemParaExcluir.comprovante_url) filesToRemove.push(itemParaExcluir.comprovante_url);
      if (itemParaExcluir.nota_fiscal_url) filesToRemove.push(itemParaExcluir.nota_fiscal_url);
      if (filesToRemove.length > 0) {
        try {
          await supabase.storage.from("comprovantes").remove(filesToRemove);
        } catch (storageErr) {
          console.warn("Aviso ao remover arquivos:", storageErr);
        }
      }

      await supabase
        .from("pagamento_recebido_empresas")
        .delete()
        .eq("pagamento_recebido_id", itemParaExcluir.db_id);

      await supabase
        .from("colaboradores_pagamento_recebido")
        .delete()
        .eq("pagamento_recebido_id", itemParaExcluir.db_id);

      const { error } = await supabase
        .from("pagamentos_recebidos")
        .delete()
        .eq("id", itemParaExcluir.db_id);

      if (error) throw error;

      if (selectedId === itemParaExcluir.id) {
        closePanel();
      }
      const idExcluido = itemParaExcluir.id;
      setItemParaExcluir(null);
      alert(`Recebimento ${idExcluido} excluído com sucesso!`);
      await fetchRecebimentos();
    } catch (err: any) {
      alert("Erro ao excluir recebimento: " + (err.message || "Verifique as permissões"));
    } finally {
      setIsSubmittingDelete(false);
    }
  }, [itemParaExcluir, userRole, selectedId, closePanel, fetchRecebimentos]);

  const copyId = useCallback(() => {
    if (!selectedReq) return;
    navigator.clipboard.writeText(selectedReq.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  }, [selectedReq]);

  const getPageNumbers = (): (number | "ellipsis")[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | "ellipsis")[] = [1];
    if (safePage > 3) pages.push("ellipsis");
    for (let p = Math.max(2, safePage - 1); p <= Math.min(totalPages - 1, safePage + 1); p++) {
      pages.push(p);
    }
    if (safePage < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  };

  const renderFormPanel = () => (
    <>
      <div className="h-12 sm:h-14 px-3.5 sm:px-5 flex items-center justify-between border-b border-[#1a1a1a] shrink-0">
        <h2 className="text-[12px] sm:text-[13px] font-semibold text-[#ddd]">
          {rightPanel === "editar" ? "EDITAR RECEBIMENTO" : "INFORMAR RECEBIMENTO (ECOCLINIC)"}
        </h2>
        <button
          onClick={closePanel}
          className="w-7 h-7 flex items-center justify-center rounded-md text-[#555] hover:text-[#999] hover:bg-[#151515] transition-colors"
        >
          <X size={15} />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4 flex-1">
          {/* Empresa Recebedora Fixa */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-[#999]">Empresa Recebedora</label>
              <span className="text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/25 text-[#34D399]">
                Recebedora fixa
              </span>
            </div>
            <div className="flex items-center gap-2.5 bg-[#080808] border border-[#10B981]/30 rounded-lg px-3 py-2 text-[12px] text-[#eee] font-semibold">
              <ArrowDownLeft size={14} className="text-[#34D399] shrink-0" />
              <span>{EMPRESA_RECEBEDORA_FIXA}</span>
            </div>
          </div>

          {/* Tipo de Pagador: Pessoa Jurídica ou Pessoa Física */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#999]">Tipo de Pagador</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormTipoPagador("juridica")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  formTipoPagador === "juridica"
                    ? "bg-[#3B82F6]/15 border-[#3B82F6] text-[#60A5FA]"
                    : "bg-[#080808] border-[#1a1a1a] text-[#666] hover:text-[#ccc]"
                }`}
              >
                <Building2 size={13} />
                <span>Pessoa Jurídica</span>
              </button>
              <button
                type="button"
                onClick={() => setFormTipoPagador("fisica")}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  formTipoPagador === "fisica"
                    ? "bg-[#3B82F6]/15 border-[#3B82F6] text-[#60A5FA]"
                    : "bg-[#080808] border-[#1a1a1a] text-[#666] hover:text-[#ccc]"
                }`}
              >
                <User size={13} />
                <span>Pessoa Física</span>
              </button>
            </div>
          </div>

          {/* Pagador: Empresa(s) ou Pessoa Física */}
          {formTipoPagador === "juridica" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-[#999]">Empresa Pagadora</label>
                {formPagadoras.length > 0 && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/25 text-[#3B82F6]">
                    {formPagadoras.length} {formPagadoras.length === 1 ? "empresa" : "empresas"}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) addPagadora(e.target.value);
                    }}
                    className="w-full appearance-none bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none transition-colors cursor-pointer"
                  >
                    <option value="">
                      {formPagadoras.length === 0
                        ? "Selecione a empresa pagadora..."
                        : "+ Adicionar outra empresa pagadora..."}
                    </option>
                    {empresas
                      .filter((c) => !formPagadoras.includes(c.nome))
                      .map((c) => (
                        <option key={c.id} value={c.nome}>
                          {c.nome}
                        </option>
                      ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCadastroEmpresa(true)}
                  title="Cadastrar nova Empresa Pagadora"
                  className="w-9 h-9 bg-[#111] border border-[#1a1a1a] hover:border-[#333] text-[#666] hover:text-white rounded-lg flex items-center justify-center transition-colors shrink-0"
                >
                  <Plus size={15} />
                </button>
              </div>
              {formPagadoras.length > 0 && (
                <div className="space-y-1">
                  {formPagadoras.map((nome) => (
                    <div
                      key={nome}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#080808] border border-[#1a1a1a] text-[11px] text-[#ccc]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 size={12} className="text-[#3B82F6] shrink-0" />
                        <span className="truncate">{nome}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePagadora(nome)}
                        title="Remover empresa"
                        className="text-[#555] hover:text-[#EF4444] transition-colors shrink-0 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#999]">
                  Nome Completo (Pessoa Física)
                </label>
                <input
                  type="text"
                  value={formPagadorNome}
                  onChange={(e) => setFormPagadorNome(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#999]">CPF (opcional)</label>
                  <input
                    type="text"
                    value={formPagadorCpf}
                    onChange={(e) => setFormPagadorCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    maxLength={14}
                    className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#999]">CNPJ (opcional)</label>
                  <input
                    type="text"
                    value={formPagadorCnpj}
                    onChange={(e) => setFormPagadorCnpj(formatCnpjMask(e.target.value))}
                    placeholder="00.000.000/0000-00"
                    maxLength={18}
                    className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tipo de Pagamento: PIX / Crédito / Débito / Dinheiro */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#999]">Tipo de Pagamento</label>
            <div className="grid grid-cols-2 gap-2">
              {FORMAS_PAGAMENTO.map((fp) => {
                const isSelected = formFormaPagamento === fp.id;
                const Icon =
                  fp.id === "pix" ? QrCode : fp.id === "dinheiro" ? Banknote : CreditCard;
                return (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => setFormFormaPagamento(fp.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#10B981]/15 border-[#10B981] text-[#34D399]"
                        : "bg-[#080808] border-[#1a1a1a] text-[#666] hover:text-[#ccc]"
                    }`}
                  >
                    <Icon size={13} />
                    <span>{fp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Valor + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#999]">Valor Recebido</label>
              <input
                type="text"
                value={formValor}
                onChange={(e) => setFormValor(e.target.value)}
                placeholder="R$ 0,00"
                className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#999]">Situação</label>
              <div className="relative">
                <select
                  value={formStatusFinanceiro}
                  onChange={(e) =>
                    setFormStatusFinanceiro(e.target.value as "Recebido" | "Pendente")
                  }
                  className="w-full appearance-none bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none cursor-pointer"
                >
                  <option value="Recebido">Recebido</option>
                  <option value="Pendente">Pendente</option>
                </select>
                <ChevronDown
                  size={13}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* Data Atendimento */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#999]">Data do Atendimento / Recebimento</label>
            <input
              type="date"
              value={formDataAtendimento}
              onChange={(e) => setFormDataAtendimento(e.target.value)}
              className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none transition-colors [color-scheme:dark]"
              required
            />
          </div>

          {/* Serviço / Observação (Destaque) */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#999]">
              Serviço Realizado / Observação
            </label>
            <textarea
              value={formObservacao}
              onChange={(e) => setFormObservacao(e.target.value)}
              placeholder="Descreva o serviço prestado (ex: ASO Admissional, Audiometria, Exame Clínico...)"
              rows={3}
              className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors resize-none"
            />
          </div>

          {/* Funcionários / Colaboradores (Opcional) */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-[#999]">
              Funcionários / Pacientes <span className="text-[#555] font-normal">(opcional)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formColabInput}
                onChange={(e) => setFormColabInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addColab();
                  }
                }}
                placeholder="Nome do funcionário ou paciente"
                className="flex-1 bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
              />
              <button
                type="button"
                onClick={addColab}
                className="w-9 h-9 bg-[#111] border border-[#1a1a1a] hover:border-[#333] text-[#666] hover:text-white rounded-lg flex items-center justify-center transition-colors shrink-0"
              >
                <Plus size={15} />
              </button>
            </div>
            {formColabs.length > 0 && (
              <div className="space-y-1">
                {formColabs.map((nome, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#080808] border border-[#1a1a1a] text-[11px] text-[#777]"
                  >
                    <span>{nome}</span>
                    <button
                      type="button"
                      onClick={() => removeColab(i)}
                      className="text-[#444] hover:text-[#999] transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Estado / Cidade */}
          <div className="grid grid-cols-5 gap-3">
            <div className="col-span-2 space-y-1">
              <label className="text-[11px] font-semibold text-[#999]">Estado</label>
              <div className="relative">
                <select
                  value={formEstado}
                  onChange={(e) => setFormEstado(e.target.value)}
                  className="w-full appearance-none bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none transition-colors cursor-pointer"
                >
                  <option>Selecione</option>
                  <option>RN</option>
                  <option>SP</option>
                  <option>RJ</option>
                  <option>CE</option>
                  <option>PE</option>
                  <option>BA</option>
                  <option>MG</option>
                </select>
                <ChevronDown
                  size={13}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none"
                />
              </div>
            </div>
            <div className="col-span-3 space-y-1">
              <label className="text-[11px] font-semibold text-[#999]">Cidade</label>
              <input
                type="text"
                value={formCidade}
                onChange={(e) => setFormCidade(e.target.value)}
                placeholder="Ex: Mossoró"
                className="w-full bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] placeholder:text-[#333] outline-none transition-colors"
              />
            </div>
          </div>

          {/* Comprovante no Supabase Storage */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-[#999]">
              Comprovante <span className="text-[#555] font-normal">(salvo no Storage · opcional)</span>
            </label>
            {rightPanel === "editar" && selectedReq?.comprovante_url && !formComprovanteFile && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#10B981]/5 border border-[#10B981]/20">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText size={13} className="text-[#34D399] shrink-0" />
                  <span className="text-[11px] text-[#34D399] truncate">
                    {selectedReq.comprovante_url.split("/").pop()}
                    {selectedReq.comprovante_size && (
                      <span className="text-[#777] ml-1">({selectedReq.comprovante_size})</span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenComprovante(selectedReq.comprovante_url!)}
                  className="text-[10px] font-semibold text-[#3B82F6] hover:underline shrink-0 cursor-pointer"
                >
                  Abrir
                </button>
              </div>
            )}
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-dashed border-[#222] hover:border-[#3B82F6]/50 bg-[#080808] cursor-pointer transition-colors">
              <input
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.webp,image/*"
                onChange={(e) => setFormComprovanteFile(e.target.files?.[0] || null)}
              />
              <div className="flex items-center gap-2 min-w-0">
                <UploadCloud size={15} className="text-[#555] shrink-0" />
                <span className="text-[11px] text-[#888] truncate">
                  {formComprovanteFile
                    ? formComprovanteFile.name
                    : rightPanel === "editar" && selectedReq?.comprovante_url
                    ? "Clique para substituir o comprovante (PDF/JPG/PNG)"
                    : "Anexar comprovante (PDF, JPG ou PNG)"}
                </span>
              </div>
              {formComprovanteFile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setFormComprovanteFile(null);
                  }}
                  className="text-[#555] hover:text-red-400 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </label>
          </div>
        </div>

        {/* Submit */}
        <div className="p-5 border-t border-[#1a1a1a] shrink-0">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-white hover:bg-[#eee] disabled:bg-[#ccc] disabled:cursor-not-allowed text-[#080808] font-semibold text-[12px] py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSubmitting
              ? "Salvando..."
              : rightPanel === "editar"
              ? "Salvar Edição"
              : "Informar Recebimento ao Financeiro"}
            {!isSubmitting && <ArrowRight size={14} />}
          </button>
        </div>
      </form>
    </>
  );

  const renderDetalhesPanel = () => {
    if (!selectedReq) return null;
    const isRecebido = selectedReq.statusFinanceiro === "Recebido";
    const canUploadComprovante = userRole === "ipa" || userRole === "financeiro";

    return (
      <>
        <div className="h-12 sm:h-14 px-3.5 sm:px-5 flex items-center justify-between border-b border-[#1a1a1a] shrink-0">
          <h2 className="text-[12px] sm:text-[13px] font-semibold text-[#ddd]">
            Detalhes do Recebimento
          </h2>
          <button
            onClick={closePanel}
            className="w-7 h-7 flex items-center justify-center rounded-md text-[#555] hover:text-[#999] hover:bg-[#151515] transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          <div className="p-3.5 sm:p-5 space-y-3.5 sm:space-y-5 flex-1">
            {/* ID */}
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold text-[#eee] tracking-tight">
                {selectedReq.id}
              </span>
              <button
                onClick={copyId}
                className="p-1 rounded hover:bg-[#151515] text-[#555] hover:text-[#999] transition-colors"
              >
                {copiedId ? (
                  <Check size={13} className="text-[#2dd4bf]" />
                ) : (
                  <Copy size={13} strokeWidth={1.5} />
                )}
              </button>
            </div>

            {/* Metadata */}
            <div className="space-y-3">
              <MetaRow
                icon={<ArrowDownLeft size={14} className="text-[#34D399]" />}
                label="Recebedora"
                value={
                  <span className="text-[#34D399] font-semibold">
                    {selectedReq.empresaRecebedora}
                  </span>
                }
              />
              <MetaRow
                icon={selectedReq.tipoPagador === "fisica" ? <User size={14} /> : <Building2 size={14} />}
                label="Tipo"
                value={selectedReq.tipoPagador === "fisica" ? "Pessoa Física" : "Pessoa Jurídica"}
              />
              {selectedReq.tipoPagador === "fisica" ? (
                <>
                  <MetaRow
                    icon={<User size={14} />}
                    label="Pagador (PF)"
                    value={selectedReq.pagadorNome || selectedReq.pagadora}
                  />
                  {selectedReq.pagadorCpf && (
                    <MetaRow icon={<FileText size={14} />} label="CPF" value={selectedReq.pagadorCpf} />
                  )}
                  {selectedReq.pagadorCnpj && (
                    <MetaRow icon={<Building2 size={14} />} label="CNPJ" value={selectedReq.pagadorCnpj} />
                  )}
                </>
              ) : selectedReq.empresasList.length > 1 ? (
                <>
                  <MetaRow
                    icon={<Building2 size={14} />}
                    label="Empresas Pagadoras"
                    value={`${selectedReq.empresasList.length} empresas`}
                  />
                  <div className="pl-6 pt-0.5 flex flex-col gap-1">
                    {selectedReq.empresasList.map((emp, i) => (
                      <span
                        key={i}
                        className="text-[11px] text-[#888] before:content-['•'] before:text-[#3B82F6] before:mr-1.5"
                      >
                        {emp}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <MetaRow
                  icon={<Building2 size={14} />}
                  label="Empresa Pagadora"
                  value={selectedReq.pagadora}
                />
              )}
              <MetaRow
                icon={<CreditCard size={14} />}
                label="Forma de Pagamento"
                value={<FormaPagamentoBadge forma={selectedReq.formaPagamento} />}
              />
              <MetaRow icon={<DollarSign size={14} />} label="Valor" value={brl(selectedReq.valor)} />
              {(selectedReq.cidade || selectedReq.estado) && (
                <MetaRow
                  icon={<MapPin size={14} />}
                  label="Localidade"
                  value={`${selectedReq.cidade}${
                    selectedReq.cidade && selectedReq.estado ? " - " : ""
                  }${selectedReq.estado}`}
                />
              )}
              <MetaRow icon={<Calendar size={14} />} label="Informado em" value={selectedReq.data} />
              {selectedReq.data_atendimento && (
                <MetaRow
                  icon={<Calendar size={14} />}
                  label="Data Atendimento"
                  value={selectedReq.data_atendimento}
                />
              )}
              {selectedReq.colaboradoresList.length > 0 && (
                <>
                  <MetaRow
                    icon={<Users size={14} />}
                    label="Funcionários"
                    value={String(selectedReq.colaboradoresList.length)}
                  />
                  <div className="pl-6 pt-1 flex flex-col gap-1">
                    {selectedReq.colaboradoresList.map((colab, i) => (
                      <span
                        key={i}
                        className="text-[11px] text-[#666] before:content-['-'] before:mr-1.5"
                      >
                        {colab}
                      </span>
                    ))}
                  </div>
                </>
              )}
              {selectedReq.solicitado_por_nome && (
                <MetaRow
                  icon={<Users size={14} />}
                  label="Informado por"
                  value={selectedReq.solicitado_por_nome}
                />
              )}

              {selectedReq.observacao && (
                <div className="pt-2 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-[10px] sm:text-[11px]">
                    <span className="text-[#444] shrink-0">
                      <FileText size={14} />
                    </span>
                    <span className="text-[#555] shrink-0">Serviço / Observação</span>
                  </div>
                  <p className="text-[#ddd] text-[11px] font-medium leading-relaxed whitespace-pre-wrap ml-[24px] bg-[#080808] border border-[#1a1a1a] rounded-lg p-2.5">
                    {selectedReq.observacao}
                  </p>
                </div>
              )}

              {/* Ações rápidas IPA */}
              {userRole === "ipa" && (
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(selectedReq.id)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#141414] hover:bg-[#1a1a1a] text-[#ccc] hover:text-white border border-[#222] hover:border-[#3B82F6]/50 text-[11px] font-medium transition-all cursor-pointer"
                  >
                    <Pencil size={12} className="text-[#3B82F6]" />
                    Editar lançamento
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemParaExcluir(selectedReq)}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 border border-red-500/20 hover:border-red-500/40 text-[11px] font-medium transition-all cursor-pointer"
                  >
                    <Trash2 size={12} className="text-red-400" />
                    Excluir lançamento
                  </button>
                </div>
              )}
            </div>

            <div className="h-px bg-[#1a1a1a]" />

            {/* Status & Comprovante */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold text-[#ddd]">Situação do Recebimento</h3>
                <StatusPill
                  label={selectedReq.statusFinanceiro}
                  variant={
                    selectedReq.statusFinanceiro === "Recebido"
                      ? "emerald"
                      : selectedReq.statusFinanceiro === "Cancelado"
                      ? "red"
                      : "default"
                  }
                />
              </div>

              {(userRole === "financeiro" || userRole === "ipa") && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#666]">Marcar como Recebido</span>
                  <button
                    type="button"
                    onClick={toggleRecebimento}
                    className={`w-10 h-[22px] flex items-center rounded-full p-[3px] transition-colors duration-200 cursor-pointer ${
                      isRecebido ? "bg-[#10B981]" : "bg-[#222]"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${
                        isRecebido ? "translate-x-[18px]" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              )}

              {/* Controle de Lançamento (Financeiro) */}
              <div className="rounded-xl border border-[#1a1a1a] bg-[#080808] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium text-[#ddd] block">
                      {userRole === "financeiro" ? "Marcar como Lançado" : "Controle Financeiro"}
                    </span>
                    <span className="text-[10px] text-[#666]">
                      {selectedReq.lancado
                        ? selectedReq.lancado_por_nome
                          ? `Lançado por ${selectedReq.lancado_por_nome}${
                              selectedReq.lancado_em
                                ? " em " +
                                  new Date(selectedReq.lancado_em).toLocaleDateString("pt-BR") +
                                  " às " +
                                  new Date(selectedReq.lancado_em).toLocaleTimeString("pt-BR", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : ""
                            }`
                          : "Já lançado pelo Financeiro"
                        : "Ainda não lançado pelo Financeiro"}
                    </span>
                  </div>
                  {userRole === "financeiro" ? (
                    <button
                      type="button"
                      onClick={() => toggleLancado(selectedReq)}
                      className={`w-10 h-[22px] flex items-center rounded-full p-[3px] transition-colors duration-200 cursor-pointer shrink-0 ${
                        selectedReq.lancado ? "bg-[#3B82F6]" : "bg-[#222]"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${
                          selectedReq.lancado ? "translate-x-[18px]" : "translate-x-0"
                        }`}
                      />
                    </button>
                  ) : (
                    <StatusPill
                      label={selectedReq.lancado ? "Lançado" : "Não Lançado"}
                      variant={selectedReq.lancado ? "blue" : "default"}
                    />
                  )}
                </div>
              </div>

              {/* Comprovante (Supabase Storage) */}
              {canUploadComprovante && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#666]">Comprovante (Supabase Storage)</span>
                    {uploadedFile && uploadedFile !== "Enviando..." && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm("Remover o comprovante deste recebimento?")) return;
                          try {
                            await supabase.storage.from("comprovantes").remove([uploadedFile]);
                            const { error } = await supabase
                              .from("pagamentos_recebidos")
                              .update({ comprovante_url: null, comprovante_size: null })
                              .eq("id", selectedReq.db_id);
                            if (error) throw error;
                            setUploadedFile(null);
                            setUploadedFileSize(null);
                            await fetchRecebimentos();
                          } catch (err: any) {
                            alert("Erro ao remover comprovante: " + err.message);
                          }
                        }}
                        className="text-[10px] text-[#666] hover:text-red-400 transition-colors cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-[#1a1a1a] hover:border-[#3B82F6]/40 bg-[#080808] cursor-pointer transition-colors group">
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          setUploadedFile("Enviando...");
                          const up = await uploadComprovanteToStorage(selectedReq.db_id, f);
                          const { error: updErr } = await supabase
                            .from("pagamentos_recebidos")
                            .update({
                              comprovante_url: up.path,
                              comprovante_size: up.size,
                              updated_at: new Date().toISOString(),
                            })
                            .eq("id", selectedReq.db_id);
                          if (updErr) throw updErr;
                          setUploadedFile(up.path);
                          setUploadedFileSize(up.size);
                          await fetchRecebimentos();
                        } catch (err: any) {
                          alert("Erro no upload do comprovante: " + err.message);
                          setUploadedFile(selectedReq.comprovante_url || null);
                          setUploadedFileSize(selectedReq.comprovante_size || null);
                        }
                      }}
                    />
                    <UploadCloud
                      size={20}
                      strokeWidth={1.5}
                      className="text-[#444] group-hover:text-[#3B82F6] transition-colors mb-1.5"
                    />
                    {uploadedFile ? (
                      <div className="flex items-center gap-2 z-10 relative">
                        <p className="text-[11px] text-[#3B82F6] font-medium truncate max-w-[190px]">
                          {uploadedFile.split("/").pop()}
                          {uploadedFileSize && (
                            <span className="text-[#888] font-normal ml-1">({uploadedFileSize})</span>
                          )}
                        </p>
                        {uploadedFile !== "Enviando..." && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleOpenComprovante(uploadedFile);
                            }}
                            className="p-1.5 rounded bg-[#111] hover:bg-[#1a1a1a] text-[#3B82F6] cursor-pointer"
                            title="Abrir comprovante"
                          >
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <p className="text-[11px] text-[#555]">Clique para enviar o comprovante</p>
                        <p className="text-[9px] text-[#333] mt-0.5">PDF (até 5MB), JPG ou PNG</p>
                      </>
                    )}
                  </label>
                </div>
              )}
            </div>
          </div>

          {(uploadedFile !== (selectedReq.comprovante_url || null) ||
            uploadedNF !== (selectedReq.nota_fiscal_url || null)) && (
            <div className="p-5 border-t border-[#1a1a1a] shrink-0">
              <button
                onClick={handleSaveDetalhes}
                className="w-full bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold text-[12px] py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                Salvar Alterações
              </button>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative w-full h-full">
      {/* Main Content */}
      <div className="flex-1 min-w-0 overflow-y-auto no-scrollbar">
        <motion.div
          key="recebimentos"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ type: "spring", bounce: 0, duration: 0.4 }}
          className="w-full p-2.5 sm:p-5 md:p-6 lg:px-8 lg:py-6 space-y-2.5 sm:space-y-4 md:space-y-5"
        >
          {tableMissing && (
            <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-xl p-4 text-[12px] text-[#fbbf24] flex items-start gap-3">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Tabela `pagamentos_recebidos` ainda não criada no Supabase</p>
                <p className="text-[11px] text-[#ccc] mt-1">
                  Execute os scripts <code className="font-mono text-white">INSTALL_SUPABASE_10_PAGAMENTOS_RECEBIDOS.sql</code> e{" "}
                  <code className="font-mono text-white">INSTALL_SUPABASE_11_RECEBIMENTOS_PF.sql</code> no SQL Editor do Supabase.
                </p>
              </div>
            </div>
          )}

          {/* STAT CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
            <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-xl p-2.5 sm:p-4 flex flex-col justify-between min-h-[76px] sm:min-h-[110px] hover:border-[#252525] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-medium text-[#666] truncate">
                  Recebimentos
                </span>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md border border-[#1a1a1a] flex items-center justify-center text-[#34D399]">
                  <ArrowDownLeft size={13} strokeWidth={1.8} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#eee] tracking-tight leading-none text-[17px] sm:text-[26px]">
                  {String(totalCount).padStart(2, "0")}
                </p>
                <p className="text-[9px] sm:text-[10px] font-medium mt-1 sm:mt-1.5 truncate text-[#34D399]">
                  Destino: {EMPRESA_RECEBEDORA_FIXA}
                </p>
              </div>
            </div>

            <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-xl p-2.5 sm:p-4 flex flex-col justify-between min-h-[76px] sm:min-h-[110px] hover:border-[#252525] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-medium text-[#666] truncate">
                  Pendentes
                </span>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md border border-[#1a1a1a] flex items-center justify-center text-[#444]">
                  <Clock size={13} strokeWidth={1.5} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#eee] tracking-tight leading-none text-[17px] sm:text-[26px]">
                  {String(totalPendentes).padStart(2, "0")}
                </p>
                <p
                  className={`text-[9px] sm:text-[10px] font-medium mt-1 sm:mt-1.5 truncate ${
                    totalPendentes > 0 ? "text-[#fbbf24]" : "text-[#2dd4bf]"
                  }`}
                >
                  {brl(valorPendente)} pendente
                </p>
              </div>
            </div>

            <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-xl p-2.5 sm:p-4 flex flex-col justify-between min-h-[76px] sm:min-h-[110px] hover:border-[#252525] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-medium text-[#666] truncate">
                  Recebidos
                </span>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md border border-[#1a1a1a] flex items-center justify-center text-[#444]">
                  <CheckCircle2 size={13} strokeWidth={1.5} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#eee] tracking-tight leading-none text-[17px] sm:text-[26px]">
                  {String(totalRecebidos).padStart(2, "0")}
                </p>
                <p className="text-[9px] sm:text-[10px] font-medium mt-1 sm:mt-1.5 truncate text-[#2dd4bf]">
                  {brl(valorRecebido)} recebidos
                </p>
              </div>
            </div>

            <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-xl p-2.5 sm:p-4 flex flex-col justify-between min-h-[76px] sm:min-h-[110px] hover:border-[#252525] transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-[11px] font-medium text-[#666] truncate">
                  Valor total
                </span>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-md border border-[#1a1a1a] flex items-center justify-center text-[#444]">
                  <DollarSign size={13} strokeWidth={1.5} />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#eee] tracking-tight leading-none text-[14px] sm:text-[20px]">
                  {brl(valorTotal)}
                </p>
                <p className="text-[9px] sm:text-[10px] font-medium mt-1 sm:mt-1.5 truncate text-[#888]">
                  {brl(valorRecebido)} recebido • {brl(valorPendente)} pend.
                </p>
              </div>
            </div>
          </div>

          {/* TABLE CONTAINER */}
          <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-xl overflow-hidden min-w-0">
            {/* Header + Filters */}
            <div className="flex flex-col gap-3 px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-[#1a1a1a]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-[12px] sm:text-[14px] font-semibold text-[#eee] truncate">
                    Pagamentos Recebidos
                  </h2>
                  <span className="text-[9px] sm:text-[10px] bg-[#10B981]/10 border border-[#10B981]/25 text-[#34D399] px-2 py-0.5 rounded-full font-semibold shrink-0">
                    {EMPRESA_RECEBEDORA_FIXA}
                  </span>
                  <span className="text-[9px] sm:text-[10px] bg-[#141414] border border-[#222] text-[#888] px-1.5 py-0.2 sm:px-2 sm:py-0.5 rounded-full font-mono shrink-0">
                    {hasActiveFilter
                      ? `${filteredRecebimentos.length}/${recebimentos.length}`
                      : recebimentos.length}
                  </span>
                </div>

                {userRole === "ipa" && (
                  <button
                    onClick={openNovoRecebimento}
                    className="hidden sm:inline-flex bg-[#3B82F6] hover:bg-[#2563EB] text-white pl-3 pr-3.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span>Novo Recebimento</span>
                    <ArrowRight size={12} />
                  </button>
                )}

                <div className="flex items-center gap-1.5 sm:hidden">
                  <div className="flex bg-[#111] border border-[#222] rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setMobileViewMode("cards")}
                      className={`px-2 py-0.5 text-[9px] font-semibold rounded transition-colors ${
                        mobileViewMode === "cards"
                          ? "bg-[#252525] text-white"
                          : "text-[#666] hover:text-[#aaa]"
                      }`}
                    >
                      Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileViewMode("table")}
                      className={`px-2 py-0.5 text-[9px] font-semibold rounded transition-colors ${
                        mobileViewMode === "table"
                          ? "bg-[#252525] text-white"
                          : "text-[#666] hover:text-[#aaa]"
                      }`}
                    >
                      Tabela
                    </button>
                  </div>

                  {userRole === "ipa" && (
                    <button
                      onClick={openNovoRecebimento}
                      className="bg-[#3B82F6] hover:bg-[#2563EB] text-white px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors flex items-center gap-1 shrink-0"
                    >
                      <span>+ Novo</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full">
                {/* Status Pills */}
                <div className="flex items-center bg-[#080808] border border-[#222] rounded-lg p-0.5 shrink-0 w-fit">
                  {(
                    [
                      { id: "all", label: "Todos" },
                      { id: "Pendente", label: "Pendentes" },
                      { id: "Recebido", label: "Recebidos" },
                    ] as const
                  ).map((opt) => {
                    const isActive = statusFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setStatusFilter(opt.id);
                          setCurrentPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer ${
                          isActive
                            ? opt.id === "Pendente"
                              ? "bg-[#F59E0B]/15 text-[#fbbf24]"
                              : opt.id === "Recebido"
                              ? "bg-[#10B981]/15 text-[#34D399]"
                              : "bg-[#222] text-[#eee]"
                            : "text-[#666] hover:text-[#ccc]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Lançamento Filter (Financeiro) */}
                <div className="inline-flex items-center bg-[#080808] border border-[#222] rounded-lg p-0.5 shrink-0">
                  {(
                    [
                      { id: "all", label: "Todos" },
                      { id: "nao_lancado", label: "Não Lançados" },
                      { id: "lancado", label: "Lançados" },
                    ] as const
                  ).map((opt) => {
                    const isActive = lancadoFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setLancadoFilter(opt.id);
                          setCurrentPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer ${
                          isActive
                            ? opt.id === "nao_lancado"
                              ? "bg-[#F59E0B]/15 text-[#fbbf24]"
                              : opt.id === "lancado"
                              ? "bg-[#3B82F6]/15 text-[#60A5FA]"
                              : "bg-[#222] text-[#eee]"
                            : "text-[#666] hover:text-[#ccc]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Search */}
                <div className="relative w-full sm:w-[210px] xl:w-[240px]">
                  <Search
                    size={13}
                    strokeWidth={1.8}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#555] pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Pesquisar pagador, serviço, CPF, CNPJ ou #ID..."
                    className="w-full bg-[#080808] border border-[#222] focus:border-[#3B82F6] rounded-lg pl-8 pr-7 py-1.5 text-[11px] text-[#ddd] placeholder:text-[#555] outline-none transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setCurrentPage(1);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#555] hover:text-[#ccc]"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* Forma de Pagamento Filter */}
                <div className="relative w-full sm:w-[135px]">
                  <CreditCard
                    size={12}
                    strokeWidth={1.8}
                    className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      formaFilter !== "all" ? "text-[#3B82F6]" : "text-[#555]"
                    }`}
                  />
                  <select
                    value={formaFilter}
                    onChange={(e) => {
                      setFormaFilter(e.target.value as "all" | FormaPagamento);
                      setCurrentPage(1);
                    }}
                    className={`w-full appearance-none bg-[#080808] border rounded-lg pl-7 pr-6 py-1.5 text-[11px] outline-none cursor-pointer transition-colors ${
                      formaFilter !== "all"
                        ? "border-[#3B82F6]/60 text-[#eee]"
                        : "border-[#222] hover:border-[#333] text-[#ccc]"
                    }`}
                  >
                    <option value="all">Pagamento</option>
                    <option value="pix">PIX</option>
                    <option value="credito">Crédito</option>
                    <option value="debito">Débito</option>
                    <option value="dinheiro">Dinheiro</option>
                  </select>
                  <ChevronDown
                    size={12}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#555] pointer-events-none"
                  />
                </div>

                {/* Empresa Pagadora / PF Filter */}
                <div className="relative w-full sm:w-[175px]">
                  <Building2
                    size={13}
                    strokeWidth={1.8}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
                      empresaFilter !== "all" ? "text-[#3B82F6]" : "text-[#555]"
                    }`}
                  />
                  <select
                    value={empresaFilter}
                    onChange={(e) => {
                      setEmpresaFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className={`w-full appearance-none bg-[#080808] border rounded-lg pl-8 pr-7 py-1.5 text-[11px] outline-none cursor-pointer transition-colors truncate ${
                      empresaFilter !== "all"
                        ? "border-[#3B82F6]/60 text-[#eee]"
                        : "border-[#222] hover:border-[#333] text-[#ccc]"
                    }`}
                  >
                    <option value="all">Todos os Pagadores</option>
                    <option value="__PF__">Apenas Pessoa Física (PF)</option>
                    {empresasFiltroOptions.map((nome) => (
                      <option key={nome} value={nome}>
                        {nome}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={12}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#555] pointer-events-none"
                  />
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-2.5 py-1.5 rounded-lg bg-[#141414] hover:bg-[#1a1a1a] border border-[#222] text-[10px] sm:text-[11px] text-[#aaa] hover:text-white font-medium transition-colors flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                  >
                    <X size={11} />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            </div>

            {/* Empty State */}
            {filteredRecebimentos.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-[#555] text-[11px]">
                  {hasActiveFilter
                    ? "Nenhum recebimento encontrado para os filtros aplicados."
                    : "Nenhum pagamento recebido informado ainda."}
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-[11px] text-[#3B82F6] hover:underline font-medium cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* MOBILE CARDS */}
                {mobileViewMode === "cards" && (
                  <div className="sm:hidden divide-y divide-[#1a1a1a]/60">
                    {paginatedRecebimentos.map((item) => {
                      const isActive = item.id === selectedId && rightPanel === "detalhes";
                      return (
                        <div
                          key={item.id}
                          onClick={() => openDetalhes(item.id)}
                          className={`p-3 transition-colors cursor-pointer active:bg-[#151515] flex flex-col gap-1.5 ${
                            isActive ? "bg-[#141414]" : "hover:bg-[#0e0e0e]"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-[#777] bg-[#141414] px-1.5 py-0.5 rounded border border-[#222]">
                                {item.id}
                              </span>
                              <span className="text-[10px] text-[#555]">{item.data}</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <FormaPagamentoBadge forma={item.formaPagamento} />
                              {userRole === "financeiro" ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleLancado(item);
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                                    item.lancado
                                      ? "bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/30"
                                      : "bg-[#F59E0B]/10 text-[#fbbf24] border-[#F59E0B]/25"
                                  }`}
                                >
                                  {item.lancado ? <Check size={10} /> : <Clock size={10} />}
                                  <span>{item.lancado ? "Lançado" : "Não Lançado"}</span>
                                </button>
                              ) : (
                                <StatusPill
                                  label={item.lancado ? "Lançado" : "Não Lançado"}
                                  variant={item.lancado ? "blue" : "default"}
                                />
                              )}
                              <StatusPill
                                label={item.statusFinanceiro}
                                variant={
                                  item.statusFinanceiro === "Recebido"
                                    ? "emerald"
                                    : item.statusFinanceiro === "Cancelado"
                                    ? "red"
                                    : "default"
                                }
                              />
                            </div>
                          </div>
                          <div className="flex items-end justify-between gap-2 mt-0.5">
                            <div className="min-w-0 flex-1">
                              <div className="text-[12px] font-semibold text-[#eee] flex items-center min-w-0">
                                <PagadorResumo item={item} compact />
                              </div>
                              {item.observacao && (
                                <p className="text-[10px] text-[#777] truncate mt-0.5">
                                  {item.observacao}
                                </p>
                              )}
                            </div>
                            <span className="text-[12px] font-bold text-[#34D399] shrink-0">
                              {brl(item.valor)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* MOBILE COMPACT TABLE */}
                {mobileViewMode === "table" && (
                  <div className="sm:hidden overflow-x-hidden">
                    <table className="w-full text-left table-fixed">
                      <thead>
                        <tr className="border-b border-[#1a1a1a]">
                          <th className="w-[62px] px-2 py-2 text-[9px] font-semibold text-[#444] uppercase tracking-wider">
                            ID
                          </th>
                          <th className="px-2 py-2 text-[9px] font-semibold text-[#444] uppercase tracking-wider">
                            Pagador / Serviço
                          </th>
                          <th className="w-[74px] px-2 py-2 text-[9px] font-semibold text-[#444] uppercase tracking-wider text-right">
                            Valor
                          </th>
                          <th className="w-[84px] px-2 py-2 text-[9px] font-semibold text-[#444] uppercase tracking-wider text-right">
                            Tipo
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedRecebimentos.map((item) => {
                          const isActive = item.id === selectedId && rightPanel === "detalhes";
                          return (
                            <tr
                              key={item.id}
                              onClick={() => openDetalhes(item.id)}
                              className={`border-b border-[#1a1a1a]/50 cursor-pointer text-[11px] ${
                                isActive ? "bg-[#111]" : "hover:bg-[#0f0f0f]"
                              }`}
                            >
                              <td className="px-2 py-2 font-mono text-[10px] text-[#555] truncate">
                                {item.id}
                              </td>
                              <td className="px-2 py-2 min-w-0">
                                <div className="font-medium text-[#ddd] text-[11px] flex items-center min-w-0">
                                  <PagadorResumo item={item} compact />
                                </div>
                                <div className="mt-0.5">
                                  <DataCell
                                    createdAt={item.created_at}
                                    fallbackData={item.data}
                                    compact
                                  />
                                </div>
                              </td>
                              <td className="px-2 py-2 text-[#888] font-medium text-right text-[10px] truncate">
                                {brl(item.valor)}
                              </td>
                              <td className="px-2 py-2 text-right">
                                <FormaPagamentoBadge forma={item.formaPagamento} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* DESKTOP TABLE */}
                <div className="hidden sm:block table-scroll">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-[#1a1a1a]">
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          ID
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Data
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Pagador (PJ / PF)
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Serviço / Obs.
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Pgto
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Valor
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Comp.
                        </th>
                        <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap">
                          Lançamento
                        </th>
                        <th
                          className={`px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap ${
                            userRole !== "ipa" ? "text-right" : ""
                          }`}
                        >
                          Status
                        </th>
                        {userRole === "ipa" && (
                          <th className="px-3 py-3 text-[10px] font-semibold text-[#444] uppercase tracking-wider whitespace-nowrap text-right">
                            Ações
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedRecebimentos.map((item) => {
                        const isActive = item.id === selectedId && rightPanel === "detalhes";
                        return (
                          <tr
                            key={item.id}
                            onClick={() => openDetalhes(item.id)}
                            className={`border-b border-[#1a1a1a]/50 cursor-pointer text-[12px] transition-colors duration-150 ${
                              isActive ? "bg-[#111]" : "hover:bg-[#0f0f0f]"
                            }`}
                          >
                            <td className="px-3 py-3 font-mono text-[11px] text-[#555] whitespace-nowrap">
                              {item.id}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <DataCell createdAt={item.created_at} fallbackData={item.data} compact />
                            </td>
                            <td className="px-3 py-3 font-medium text-[#ddd] max-w-[200px] xl:max-w-[240px]">
                              <div className="truncate">
                                <PagadorResumo item={item} compact />
                              </div>
                            </td>
                            <td className="px-3 py-3 text-[#888] max-w-[180px] xl:max-w-[240px]">
                              <p className="truncate" title={item.observacao || ""}>
                                {item.observacao || <span className="text-[#444] italic">—</span>}
                              </p>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <FormaPagamentoBadge forma={item.formaPagamento} />
                            </td>
                            <td className="px-3 py-3 text-[#999] font-medium whitespace-nowrap tabular-nums">
                              {brl(item.valor)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {item.comprovante_url ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenComprovante(item.comprovante_url!);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[#3B82F6]/10 text-[#60A5FA] border border-[#3B82F6]/20 hover:bg-[#3B82F6]/20 transition-colors cursor-pointer"
                                  title="Abrir comprovante no Storage"
                                >
                                  <FileText size={11} />
                                  <span>Ver</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#444]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {userRole === "financeiro" ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleLancado(item);
                                  }}
                                  title={
                                    item.lancado
                                      ? item.lancado_por_nome
                                        ? `Lançado por ${item.lancado_por_nome} — clique para desmarcar`
                                        : "Lançado — clique para desmarcar"
                                      : "Clique para marcar como Lançado"
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                                    item.lancado
                                      ? "bg-[#3B82F6]/12 text-[#60A5FA] border-[#3B82F6]/25 hover:bg-[#3B82F6]/20"
                                      : "bg-[#F59E0B]/10 text-[#fbbf24] border-[#F59E0B]/25 hover:bg-[#F59E0B]/20"
                                  }`}
                                >
                                  {item.lancado ? (
                                    <CheckCircle2 size={11} />
                                  ) : (
                                    <Clock size={11} />
                                  )}
                                  <span>{item.lancado ? "Lançado" : "Não Lançado"}</span>
                                </button>
                              ) : (
                                <StatusPill
                                  label={item.lancado ? "Lançado" : "Não Lançado"}
                                  variant={item.lancado ? "blue" : "default"}
                                />
                              )}
                            </td>
                            <td
                              className={`px-3 py-3 whitespace-nowrap ${
                                userRole !== "ipa" ? "text-right" : ""
                              }`}
                            >
                              <StatusPill
                                label={item.statusFinanceiro}
                                variant={
                                  item.statusFinanceiro === "Recebido"
                                    ? "emerald"
                                    : item.statusFinanceiro === "Cancelado"
                                    ? "red"
                                    : "default"
                                }
                              />
                            </td>
                            {userRole === "ipa" && (
                              <td className="px-3 py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setItemParaExcluir(item);
                                  }}
                                  className="p-1.5 rounded-lg text-[#555] hover:text-red-400 hover:bg-red-500/10 transition-colors inline-flex items-center justify-center cursor-pointer"
                                  title="Excluir lançamento"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* PAGINAÇÃO (15 itens/página) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3 border-t border-[#1a1a1a] bg-[#0a0a0a]">
                  <p className="text-[10px] sm:text-[11px] text-[#666] tabular-nums">
                    Mostrando{" "}
                    <span className="text-[#ccc] font-medium">
                      {(safePage - 1) * ITEMS_PER_PAGE + 1}
                    </span>
                    –
                    <span className="text-[#ccc] font-medium">
                      {Math.min(safePage * ITEMS_PER_PAGE, filteredRecebimentos.length)}
                    </span>{" "}
                    de{" "}
                    <span className="text-[#ccc] font-medium">{filteredRecebimentos.length}</span>{" "}
                    {filteredRecebimentos.length === 1 ? "recebimento" : "recebimentos"}
                  </p>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                      disabled={safePage <= 1}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#222] bg-[#080808] hover:bg-[#141414] disabled:opacity-40 disabled:cursor-not-allowed text-[10px] sm:text-[11px] text-[#bbb] font-medium transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={13} />
                      <span>Anterior</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {getPageNumbers().map((p, idx) =>
                        p === "ellipsis" ? (
                          <span
                            key={`el-${idx}`}
                            className="px-1.5 text-[11px] text-[#555] select-none"
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setCurrentPage(p)}
                            className={`min-w-[28px] h-7 px-2 rounded-lg text-[11px] font-medium tabular-nums border transition-colors cursor-pointer ${
                              p === safePage
                                ? "bg-[#3B82F6] border-[#3B82F6] text-white font-semibold"
                                : "bg-[#080808] border-[#222] text-[#888] hover:text-[#eee] hover:bg-[#141414]"
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                      disabled={safePage >= totalPages}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#222] bg-[#080808] hover:bg-[#141414] disabled:opacity-40 disabled:cursor-not-allowed text-[10px] sm:text-[11px] text-[#bbb] font-medium transition-colors cursor-pointer"
                    >
                      <span>Próxima</span>
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* RIGHT PANEL MOBILE */}
      <AnimatePresence>
        {rightPanel !== "none" && (
          <motion.aside
            key="rec-panel-mobile"
            initial={{ x: "100%", opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
            className="md:hidden absolute inset-y-0 right-0 z-50 w-full bg-[#0c0c0c] flex flex-col shrink-0 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
          >
            {rightPanel === "nova" || rightPanel === "editar"
              ? renderFormPanel()
              : renderDetalhesPanel()}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* RIGHT PANEL DESKTOP */}
      <AnimatePresence>
        {rightPanel !== "none" && (
          <motion.aside
            key="rec-panel-desktop"
            initial={{ marginRight: -380, opacity: 0.5 }}
            animate={{ marginRight: 0, opacity: 1 }}
            exit={{ marginRight: -380, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
            className="hidden md:flex absolute inset-y-0 right-0 xl:relative z-40 w-[360px] xl:w-[380px] h-full min-h-0 bg-[#0c0c0c] border-l border-[#1a1a1a] flex-col shrink-0 shadow-[0_0_40px_rgba(0,0,0,0.5)]"
          >
            {rightPanel === "nova" || rightPanel === "editar"
              ? renderFormPanel()
              : renderDetalhesPanel()}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* MODAL CADASTRO EMPRESA PAGADORA */}
      {showCadastroEmpresa && (
        <CadastroPagadoraModal
          onClose={() => setShowCadastroEmpresa(false)}
          onSuccess={(newEmp) => {
            onEmpresaCadastrada(newEmp);
            addPagadora(newEmp.nome);
            setShowCadastroEmpresa(false);
          }}
        />
      )}

      {/* MODAL CONFIRMAR EXCLUSÃO */}
      {itemParaExcluir && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#0c0c0c] border border-[#222] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="h-14 px-6 flex items-center justify-between border-b border-[#1a1a1a]">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle size={16} />
                <h2 className="text-[14px] font-semibold text-[#eee]">Excluir Recebimento</h2>
              </div>
              <button
                type="button"
                onClick={() => !isSubmittingDelete && setItemParaExcluir(null)}
                className="p-1.5 text-[#555] hover:text-[#bbb] rounded-lg"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-[12px] text-[#aaa] leading-relaxed">
                Tem certeza que deseja excluir permanentemente o lançamento{" "}
                <strong className="text-white font-mono">{itemParaExcluir.id}</strong>?
              </p>
              <div className="bg-[#080808] border border-[#1a1a1a] rounded-xl p-3.5 space-y-2 text-[11px]">
                <div className="flex justify-between gap-3">
                  <span className="text-[#666]">Recebedora:</span>
                  <span className="text-[#34D399] font-semibold">
                    {itemParaExcluir.empresaRecebedora}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#666] shrink-0">Pagador:</span>
                  <span className="text-[#ccc] font-medium text-right">
                    {itemParaExcluir.pagadora}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#666]">Pagamento:</span>
                  <span className="text-[#ccc] font-medium">
                    {formatFormaPagamento(itemParaExcluir.formaPagamento)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#666]">Valor:</span>
                  <span className="text-[#3B82F6] font-semibold">
                    {brl(itemParaExcluir.valor)}
                  </span>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-[#090909] border-t border-[#1a1a1a] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmittingDelete}
                onClick={() => setItemParaExcluir(null)}
                className="px-4 py-2 rounded-lg bg-[#141414] hover:bg-[#1a1a1a] text-[#888] hover:text-white border border-[#222] text-[11px] font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSubmittingDelete}
                onClick={handleConfirmarExclusao}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={12} />
                <span>{isSubmittingDelete ? "Excluindo..." : "Confirmar Exclusão"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Modal Rápido de Cadastro de Empresa Pagadora (CNPJ) ── */
function CadastroPagadoraModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (emp: EmpresaOption) => void;
}) {
  const [cnpj, setCnpj] = useState("");
  const [loading, setLoading] = useState(false);
  const [dados, setDados] = useState<any>(null);

  const fetchCnpj = async () => {
    const cleanCnpj = cnpj.replace(/\D/g, "");
    if (cleanCnpj.length !== 14) return alert("CNPJ inválido. Digite 14 números.");
    setLoading(true);
    try {
      const res = await fetch(`/api/cnpj?cnpj=${cleanCnpj}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CNPJ não encontrado");
      setDados(data);
    } catch (e: any) {
      alert(e.message || "Erro ao buscar CNPJ.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!dados) return;
    const cleanCnpj = (dados.cnpj || cnpj || "").replace(/\D/g, "").slice(0, 14);
    const cleanCep = dados.cep ? String(dados.cep).replace(/\D/g, "").slice(0, 8) : null;
    const cleanEstado = dados.uf ? String(dados.uf).trim().slice(0, 2).toUpperCase() : null;

    setLoading(true);
    try {
      const insertData = {
        cnpj: cleanCnpj,
        razao_social: dados.razao_social || dados.nome_fantasia || dados.nome || "Sem Nome",
        nome: dados.nome_fantasia || dados.razao_social || dados.nome || "Sem Nome",
        cep: cleanCep,
        logradouro: dados.logradouro || null,
        numero: dados.numero || null,
        bairro: dados.bairro || null,
        cidade: dados.municipio || null,
        estado: cleanEstado,
        telefone: dados.ddd_telefone_1 || dados.telefone || null,
        email: dados.email || null,
      };

      let resData;
      const { data, error } = await supabase
        .from("empresas_clientes")
        .insert(insertData)
        .select()
        .single();

      if (error) {
        if (
          error.code === "23505" ||
          error.message?.includes("duplicate key") ||
          error.message?.includes("unique")
        ) {
          const { data: existing, error: fetchErr } = await supabase
            .from("empresas_clientes")
            .select()
            .eq("cnpj", cleanCnpj)
            .single();
          if (existing && !fetchErr) resData = existing;
          else throw error;
        } else {
          throw error;
        }
      } else {
        resData = data;
      }

      onSuccess({
        id: resData.id,
        nome: resData.nome,
        estado: resData.estado,
        cidade: resData.cidade,
      });
    } catch (e: any) {
      alert("Erro ao salvar empresa: " + (e.message || "Erro desconhecido"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#0c0c0c] border border-[#1a1a1a] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="h-14 px-6 flex items-center justify-between border-b border-[#1a1a1a]">
          <h2 className="text-[14px] font-semibold text-[#ddd]">
            Cadastrar nova Empresa Pagadora
          </h2>
          <button onClick={onClose} type="button" className="text-[#555] hover:text-[#eee]">
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-semibold text-[#999]">CNPJ da Empresa</label>
              <button
                type="button"
                onClick={() =>
                  setDados({
                    razao_social: "",
                    nome_fantasia: "",
                    municipio: "",
                    uf: "",
                  })
                }
                className="text-[11px] text-[#3B82F6] hover:underline"
              >
                Preencher manualmente
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    fetchCnpj();
                  }
                }}
                placeholder="Digite os 14 números do CNPJ..."
                className="flex-1 bg-[#080808] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-4 py-2.5 text-[13px] text-[#ccc] outline-none"
                maxLength={18}
              />
              <button
                type="button"
                onClick={fetchCnpj}
                disabled={loading}
                className="bg-[#111] border border-[#1a1a1a] hover:bg-[#1a1a1a] text-[#ccc] px-4 rounded-lg text-[12px] font-semibold disabled:opacity-50"
              >
                {loading ? "Buscando..." : "Buscar"}
              </button>
            </div>
          </div>

          {dados && (
            <div className="bg-[#080808] border border-[#1a1a1a] rounded-xl p-4 space-y-3">
              <div>
                <label className="text-[10px] text-[#666] uppercase font-semibold mb-1 block">
                  Nome Fantasia / Nome
                </label>
                <input
                  type="text"
                  value={dados.nome_fantasia || dados.razao_social || ""}
                  onChange={(e) => setDados({ ...dados, nome_fantasia: e.target.value })}
                  className="w-full bg-[#0c0c0c] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[13px] text-[#eee] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-[#666] uppercase font-semibold mb-1 block">
                  Razão Social
                </label>
                <input
                  type="text"
                  value={dados.razao_social || ""}
                  onChange={(e) => setDados({ ...dados, razao_social: e.target.value })}
                  className="w-full bg-[#0c0c0c] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#bbb] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-[#666] uppercase font-semibold mb-1 block">
                    Cidade
                  </label>
                  <input
                    type="text"
                    value={dados.municipio || ""}
                    onChange={(e) => setDados({ ...dados, municipio: e.target.value })}
                    className="w-full bg-[#0c0c0c] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-[#666] uppercase font-semibold mb-1 block">
                    UF
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={dados.uf || ""}
                    onChange={(e) => setDados({ ...dados, uf: e.target.value.toUpperCase() })}
                    className="w-full bg-[#0c0c0c] border border-[#1a1a1a] focus:border-[#3B82F6] rounded-lg px-3 py-2 text-[12px] text-[#ccc] outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-[#1a1a1a] flex justify-end gap-3 bg-[#0a0a0a]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-[12px] font-semibold text-[#888] hover:text-[#ccc]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!dados || loading}
            className="bg-[#3B82F6] hover:bg-[#2563EB] disabled:bg-[#1a1a1a] disabled:text-[#555] text-white px-6 py-2 rounded-lg text-[12px] font-semibold"
          >
            {loading ? "Salvando..." : "Cadastrar e Selecionar"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  CycleBlock,
  Exam,
  Flashcard,
  QuestionSummary,
  ScoringSystem,
  StudyCycle,
  StudySession,
  StudyType,
  Subject,
  Topic,
} from "@/types/database";
import { generateStudyCycle } from "@/lib/cycle-generator";

export interface ActiveTimerState {
  mode: "free" | "pomodoro";
  pomodoroMinutes: number;
  isRunning: boolean;
  accumulatedSeconds: number;
  startedAtMs: number | null;
  subjectId: string;
  topicId: string;
  cycleBlockId: string;
  studyType: StudyType;
}

const DEFAULT_TIMER: ActiveTimerState = {
  mode: "free",
  pomodoroMinutes: 50,
  isRunning: false,
  accumulatedSeconds: 0,
  startedAtMs: null,
  subjectId: "",
  topicId: "",
  cycleBlockId: "",
  studyType: "theory",
};

const TIMER_STORAGE_KEY = "bizu_tracker_active_timer_v1";
const EXAM_STORAGE_KEY = "bizu_tracker_active_exam_v1";
const GEMINI_STORAGE_KEY = "bizu_tracker_gemini_key_v1";
const DEEPSEEK_STORAGE_KEY = "bizu_tracker_deepseek_key_v1";
const AI_PROVIDER_STORAGE_KEY = "bizu_tracker_ai_provider_v1";

export type AiProvider = "gemini" | "deepseek";

export interface RecordSessionInput {
  subjectId: string;
  topicId?: string | null;
  cycleBlockId?: string | null;
  studyType: StudyType;
  durationSeconds: number;
  questionsAttempted: number;
  questionsCorrect: number;
  questionsBlank?: number;
  notes?: string;
  markTheoryDone?: boolean;
  markReviewDone?: boolean;
  markQuestionsDone?: boolean;
}

interface StudyContextValue {
  userEmail: string | null;
  loading: boolean;
  clientNow: Date | null;
  exams: Exam[];
  activeExam: Exam | null;
  subjects: Subject[];
  topics: Topic[];
  activeCycle: StudyCycle | null;
  cycleBlocks: CycleBlock[];
  sessions: StudySession[];
  summaries: QuestionSummary[];
  flashcards: Flashcard[];
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;
  deepseekApiKey: string;
  setDeepseekApiKey: (key: string) => void;
  aiProvider: AiProvider;
  setAiProvider: (provider: AiProvider) => void;
  selectExam: (examId: string) => void;
  refreshData: () => Promise<void>;
  createExam: (input: {
    title: string;
    examBoard: string;
    position: string;
    examDate: string | null;
    scoringSystem: ScoringSystem;
    weeklyHoursGoal: number;
  }) => Promise<Exam | null>;
  deleteExam: (examId: string) => Promise<void>;
  createStarterExamTemplate: () => Promise<void>;
  // Timer
  timer: ActiveTimerState;
  elapsedSeconds: number;
  toggleTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  updateTimerConfig: (patch: Partial<ActiveTimerState>) => void;
  startBlockTimer: (params: {
    subjectId: string;
    topicId?: string;
    cycleBlockId?: string;
    studyType?: StudyType;
  }) => void;
  recordStudySession: (input: RecordSessionInput) => Promise<void>;
}

const StudyContext = createContext<StudyContextValue | undefined>(undefined);

function playCompletionBeep() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + i * 0.16 + 0.35
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.36);
    });
  } catch {
    // Browser blocked audio without gesture
  }
}

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [exams, setExams] = useState<Exam[]>([]);
  const [activeExamId, setActiveExamId] = useState<string>("");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [activeCycle, setActiveCycle] = useState<StudyCycle | null>(null);
  const [cycleBlocks, setCycleBlocks] = useState<CycleBlock[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [summaries, setSummaries] = useState<QuestionSummary[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);

  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(GEMINI_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [deepseekApiKey, setDeepseekApiKeyState] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(DEEPSEEK_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [aiProvider, setAiProviderState] = useState<AiProvider>(() => {
    if (typeof window === "undefined") return "gemini";
    try {
      const saved = localStorage.getItem(AI_PROVIDER_STORAGE_KEY);
      return saved === "deepseek" ? "deepseek" : "gemini";
    } catch {
      return "gemini";
    }
  });
  const [timer, setTimer] = useState<ActiveTimerState>(() => {
    if (typeof window === "undefined") return DEFAULT_TIMER;
    try {
      const savedTimer = localStorage.getItem(TIMER_STORAGE_KEY);
      if (savedTimer) {
        return {
          ...DEFAULT_TIMER,
          ...(JSON.parse(savedTimer) as ActiveTimerState),
        };
      }
    } catch {
      // Ignore
    }
    return DEFAULT_TIMER;
  });
  const [nowTick, setNowTick] = useState<number>(0);
  const [clientNow, setClientNow] = useState<Date | null>(null);
  const pomodoroAlertedRef = useRef(false);

  // Persist timer changes
  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage quota error
    }
  }, [timer]);

  // Live 1s tick when timer is running
  useEffect(() => {
    if (!timer.isRunning) return;
    const immediate = window.setTimeout(() => {
      setNowTick(Date.now());
    }, 0);
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(id);
    };
  }, [timer.isRunning]);

  const elapsedSeconds = useMemo(() => {
    if (!timer.isRunning || !timer.startedAtMs || nowTick === 0) {
      return timer.accumulatedSeconds;
    }
    const delta = Math.max(0, Math.floor((nowTick - timer.startedAtMs) / 1000));
    return timer.accumulatedSeconds + delta;
  }, [timer.isRunning, timer.startedAtMs, timer.accumulatedSeconds, nowTick]);

  // Auto-pause & beep when Pomodoro target is reached
  useEffect(() => {
    if (
      timer.mode === "pomodoro" &&
      timer.isRunning &&
      elapsedSeconds >= timer.pomodoroMinutes * 60 &&
      !pomodoroAlertedRef.current
    ) {
      pomodoroAlertedRef.current = true;
      playCompletionBeep();
      setTimer((prev) => ({
        ...prev,
        isRunning: false,
        accumulatedSeconds: prev.pomodoroMinutes * 60,
        startedAtMs: null,
      }));
    }
  }, [timer.mode, timer.isRunning, timer.pomodoroMinutes, elapsedSeconds]);

  const setGeminiApiKey = useCallback((key: string) => {
    setGeminiApiKeyState(key);
    try {
      if (key.trim()) {
        localStorage.setItem(GEMINI_STORAGE_KEY, key.trim());
      } else {
        localStorage.removeItem(GEMINI_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const setDeepseekApiKey = useCallback((key: string) => {
    setDeepseekApiKeyState(key);
    try {
      if (key.trim()) {
        localStorage.setItem(DEEPSEEK_STORAGE_KEY, key.trim());
      } else {
        localStorage.removeItem(DEEPSEEK_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const setAiProvider = useCallback((provider: AiProvider) => {
    setAiProviderState(provider);
    try {
      localStorage.setItem(AI_PROVIDER_STORAGE_KEY, provider);
    } catch {
      // Ignore
    }
  }, []);

  const loadExamDetails = useCallback(
    async (examId: string) => {
      const [
        subjectsRes,
        cyclesRes,
        sessionsRes,
        summariesRes,
        flashcardsRes,
      ] = await Promise.all([
        supabase
          .from("subjects")
          .select("*")
          .eq("exam_id", examId)
          .order("order_index", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("study_cycles")
          .select("*")
          .eq("exam_id", examId)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("study_sessions")
          .select("*")
          .eq("exam_id", examId)
          .order("studied_at", { ascending: false })
          .limit(300),
        supabase
          .from("question_summaries")
          .select("*")
          .eq("exam_id", examId)
          .order("created_at", { ascending: false }),
        supabase
          .from("flashcards")
          .select("*")
          .eq("exam_id", examId)
          .order("next_review_at", { ascending: true }),
      ]);

      const loadedSubjects = subjectsRes.data || [];
      setSubjects(loadedSubjects);
      setSessions(sessionsRes.data || []);
      setSummaries(summariesRes.data || []);
      setFlashcards(flashcardsRes.data || []);

      if (loadedSubjects.length > 0) {
        const subjectIds = loadedSubjects.map((s) => s.id);
        const { data: topicsData } = await supabase
          .from("topics")
          .select("*")
          .in("subject_id", subjectIds)
          .order("order_index", { ascending: true })
          .order("created_at", { ascending: true });
        setTopics(topicsData || []);
      } else {
        setTopics([]);
      }

      const currentCycle = cyclesRes.data?.[0] || null;
      setActiveCycle(currentCycle);

      if (currentCycle) {
        const { data: blocksData } = await supabase
          .from("cycle_blocks")
          .select("*")
          .eq("cycle_id", currentCycle.id)
          .order("order_index", { ascending: true });
        setCycleBlocks(blocksData || []);
      } else {
        setCycleBlocks([]);
      }
    },
    [supabase]
  );

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setClientNow(new Date());
      setUserEmail(user?.email ?? null);

      if (!user) {
        setExams([]);
        setLoading(false);
        return;
      }

      const { data: examsData } = await supabase
        .from("exams")
        .select("*")
        .order("created_at", { ascending: false });

      const list = examsData || [];
      setExams(list);

      if (list.length === 0) {
        setSubjects([]);
        setTopics([]);
        setActiveCycle(null);
        setCycleBlocks([]);
        setSessions([]);
        setSummaries([]);
        setFlashcards([]);
        setLoading(false);
        return;
      }

      const savedExamId =
        typeof window !== "undefined"
          ? localStorage.getItem(EXAM_STORAGE_KEY)
          : null;
      const targetExam =
        list.find((e) => e.id === activeExamId) ||
        list.find((e) => e.id === savedExamId) ||
        list[0];

      setActiveExamId(targetExam.id);
      await loadExamDetails(targetExam.id);
    } finally {
      setLoading(false);
    }
  }, [supabase, activeExamId, loadExamDetails]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled) return;
      setClientNow(new Date());
      setUserEmail(user?.email ?? null);

      if (!user) {
        setExams([]);
        setLoading(false);
        return;
      }

      const { data: examsData } = await supabase
        .from("exams")
        .select("*")
        .order("created_at", { ascending: false });

      if (cancelled) return;
      const list = examsData || [];
      setExams(list);

      if (list.length === 0) {
        setLoading(false);
        return;
      }

      const savedExamId =
        typeof window !== "undefined"
          ? localStorage.getItem(EXAM_STORAGE_KEY)
          : null;
      const targetExam =
        list.find((e) => e.id === savedExamId) || list[0];

      setActiveExamId(targetExam.id);
      await loadExamDetails(targetExam.id);
      if (!cancelled) {
        setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [supabase, loadExamDetails]);

  const selectExam = useCallback(
    (examId: string) => {
      setActiveExamId(examId);
      try {
        localStorage.setItem(EXAM_STORAGE_KEY, examId);
      } catch {
        // Ignore
      }
      setLoading(true);
      void loadExamDetails(examId).finally(() => setLoading(false));
    },
    [loadExamDetails]
  );

  const activeExam = useMemo(
    () => exams.find((e) => e.id === activeExamId) || exams[0] || null,
    [exams, activeExamId]
  );

  const createExam = useCallback(
    async (input: {
      title: string;
      examBoard: string;
      position: string;
      examDate: string | null;
      scoringSystem: ScoringSystem;
      weeklyHoursGoal: number;
    }) => {
      const { data, error } = await supabase
        .from("exams")
        .insert({
          title: input.title,
          exam_board: input.examBoard,
          position: input.position,
          exam_date: input.examDate || null,
          scoring_system: input.scoringSystem,
          weekly_hours_goal: input.weeklyHoursGoal,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message || "Erro ao criar concurso.");
      }

      setExams((prev) => [data, ...prev]);
      setActiveExamId(data.id);
      try {
        localStorage.setItem(EXAM_STORAGE_KEY, data.id);
      } catch {
        // Ignore
      }
      await loadExamDetails(data.id);
      return data;
    },
    [supabase, loadExamDetails]
  );

  const deleteExam = useCallback(
    async (examId: string) => {
      await supabase.from("exams").delete().eq("id", examId);
      await refreshData();
    },
    [supabase, refreshData]
  );

  const createStarterExamTemplate = useCallback(async () => {
    setLoading(true);
    try {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 110);
      const isoDate = futureDate.toISOString().split("T")[0];

      const { data: exam, error: examErr } = await supabase
        .from("exams")
        .insert({
          title: "Analista de Tribunais / Área Administrativa",
          exam_board: "FGV",
          position: "Analista Judiciário",
          exam_date: isoDate,
          scoring_system: "multiple_choice",
          weekly_hours_goal: 20,
        })
        .select("*")
        .single();

      if (examErr || !exam) throw new Error(examErr?.message);

      const templateSubjects = [
        {
          name: "Direito Constitucional",
          color: "#6366f1",
          weight: 2,
          questions_count: 12,
          proficiency_level: 2,
          order_index: 0,
          topics: [
            { code: "1", title: "Princípios Fundamentais e Aplicabilidade das Normas" },
            { code: "2", title: "Direitos e Garantias Fundamentais (Art. 5º ao 17)" },
            { code: "3", title: "Organização Político-Administrativa do Estado" },
            { code: "4", title: "Poder Judiciário e Funções Essenciais à Justiça" },
          ],
        },
        {
          name: "Direito Administrativo",
          color: "#10b981",
          weight: 2,
          questions_count: 14,
          proficiency_level: 1,
          order_index: 1,
          topics: [
            { code: "1", title: "Regime Jurídico-Administrativo e Princípios (LIMPE)" },
            { code: "2", title: "Poderes da Administração e Abuso de Poder" },
            { code: "3", title: "Atos Administrativos: Requisitos, Atributos e Extinção" },
            { code: "4", title: "Nova Lei de Licitações e Contratos (Lei 14.133/2021)" },
            { code: "5", title: "Responsabilidade Civil do Estado (Art. 37, §6º)" },
          ],
        },
        {
          name: "Língua Portuguesa",
          color: "#f59e0b",
          weight: 2,
          questions_count: 15,
          proficiency_level: 3,
          order_index: 2,
          topics: [
            { code: "1", title: "Interpretação, Coesão e Coerência Textual" },
            { code: "2", title: "Reescrita de Frases e Pontuação" },
            { code: "3", title: "Concordância Verbal/Nominal e Regência (Crase)" },
          ],
        },
        {
          name: "Raciocínio Lógico",
          color: "#ec4899",
          weight: 1,
          questions_count: 10,
          proficiency_level: 2,
          order_index: 3,
          topics: [
            { code: "1", title: "Tabelas-Verdade, Equivalências e Leis de De Morgan" },
            { code: "2", title: "Argumentação Lógica e Diagramas de Conjuntos" },
            { code: "3", title: "Análise Combinatória e Probabilidade" },
          ],
        },
        {
          name: "Administração Pública & AFO",
          color: "#0ea5e9",
          weight: 1.5,
          questions_count: 10,
          proficiency_level: 2,
          order_index: 4,
          topics: [
            { code: "1", title: "PPA, LDO e LOA — Ciclo Orçamentário" },
            { code: "2", title: "Princípios Orçamentários e Créditos Adicionais" },
          ],
        },
      ];

      const { data: insertedSubjects } = await supabase
        .from("subjects")
        .insert(
          templateSubjects.map((s) => ({
            exam_id: exam.id,
            name: s.name,
            color: s.color,
            weight: s.weight,
            questions_count: s.questions_count,
            proficiency_level: s.proficiency_level,
            order_index: s.order_index,
          }))
        )
        .select("*");

      const createdSubjects = insertedSubjects || [];

      // Insert topics
      const topicsToInsert: Array<{
        subject_id: string;
        code: string;
        title: string;
        order_index: number;
      }> = [];

      createdSubjects.forEach((sub) => {
        const match = templateSubjects.find((t) => t.name === sub.name);
        match?.topics.forEach((tp, idx) => {
          topicsToInsert.push({
            subject_id: sub.id,
            code: tp.code,
            title: tp.title,
            order_index: idx,
          });
        });
      });

      const { data: insertedTopics } = await supabase
        .from("topics")
        .insert(topicsToInsert)
        .select("*");

      // Generate intelligent initial study cycle
      const generated = generateStudyCycle(
        createdSubjects.map((s) => ({
          id: s.id,
          name: s.name,
          weight: Number(s.weight),
          questionsCount: s.questions_count,
          proficiencyLevel: s.proficiency_level,
          topics: (insertedTopics || [])
            .filter((t) => t.subject_id === s.id)
            .map((t) => ({ id: t.id, code: t.code, title: t.title })),
        })),
        { weeklyHoursGoal: 20, blockDurationMinutes: 60 }
      );

      const { data: cycle } = await supabase
        .from("study_cycles")
        .insert({
          exam_id: exam.id,
          name: "Ciclo Base Ponderado (20h/sem)",
          weekly_hours_goal: 20,
          block_duration_minutes: 60,
          current_round: 1,
        })
        .select("*")
        .single();

      if (cycle && generated.blocks.length > 0) {
        await supabase.from("cycle_blocks").insert(
          generated.blocks.map((b) => ({
            cycle_id: cycle.id,
            subject_id: b.subjectId,
            order_index: b.orderIndex,
            target_minutes: b.targetMinutes,
            focus_hint: b.focusHint,
            topic_ids: b.topicIds,
          }))
        );
      }

      // Add 1 sample Bizu + 2 sample Flashcards so the user sees how Bizuário & Flashcards connect
      const admSubject = createdSubjects.find(
        (s) => s.name === "Direito Administrativo"
      );
      const admTopic = insertedTopics?.find(
        (t) =>
          t.subject_id === admSubject?.id && t.title.includes("Atos Administrativos")
      );

      if (admSubject) {
        const { data: sampleBizu } = await supabase
          .from("question_summaries")
          .insert({
            exam_id: exam.id,
            subject_id: admSubject.id,
            topic_id: admTopic?.id ?? null,
            exam_board: "FGV",
            question_statement:
              "Questão cobrou se todo ato administrativo goza de autoexecutoriedade (ex: cobrança administrativa de multa não paga).",
            error_reason: "trap",
            bizu_summary:
              "A autoexecutoriedade NÃO está presente em todos os atos administrativos! Ela só existe quando expressamente prevista em lei (ex: retenção de veículo) ou em situação de urgência (ex: demolição de prédio em ruína). Multa precisa de execução judicial se não paga!",
            key_rule:
              "Bizu PATI: Presunção de legitimidade e Tipicidade estão em TODOS; Autoexecutoriedade e Imperatividade NÃO estão em todos!",
          })
          .select("*")
          .single();

        await supabase.from("flashcards").insert([
          {
            exam_id: exam.id,
            subject_id: admSubject.id,
            topic_id: admTopic?.id ?? null,
            question_summary_id: sampleBizu?.id ?? null,
            front:
              "A cobrança coativa do valor de uma multa administrativa possui autoexecutoriedade?",
            back: "NÃO! Impor a multa é ato imperativo, mas cobrar o pagamento forçado depende do Poder Judiciário (execução fiscal).",
          },
          {
            exam_id: exam.id,
            subject_id: admSubject.id,
            topic_id: admTopic?.id ?? null,
            question_summary_id: sampleBizu?.id ?? null,
            front:
              "Quais atributos do ato administrativo (PATI) estão presentes em TODOS os atos?",
            back: "Presunção de legitimidade/veracidade e Tipicidade. (Imperatividade e Autoexecutoriedade não estão em todos).",
          },
        ]);
      }

      setActiveExamId(exam.id);
      try {
        localStorage.setItem(EXAM_STORAGE_KEY, exam.id);
      } catch {
        // Ignore
      }
      await refreshData();
    } finally {
      setLoading(false);
    }
  }, [supabase, refreshData]);

  // Timer operations
  const toggleTimer = useCallback(() => {
    pomodoroAlertedRef.current = false;
    const now = Date.now();
    setNowTick(now);
    setTimer((prev) => {
      if (prev.isRunning) {
        const delta = prev.startedAtMs
          ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
          : 0;
        return {
          ...prev,
          isRunning: false,
          accumulatedSeconds: prev.accumulatedSeconds + delta,
          startedAtMs: null,
        };
      }
      return {
        ...prev,
        isRunning: true,
        startedAtMs: now,
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    setTimer((prev) => {
      if (!prev.isRunning) return prev;
      const delta = prev.startedAtMs
        ? Math.max(0, Math.floor((Date.now() - prev.startedAtMs) / 1000))
        : 0;
      return {
        ...prev,
        isRunning: false,
        accumulatedSeconds: prev.accumulatedSeconds + delta,
        startedAtMs: null,
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    pomodoroAlertedRef.current = false;
    setTimer((prev) => ({
      ...prev,
      isRunning: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
    }));
  }, []);

  const updateTimerConfig = useCallback((patch: Partial<ActiveTimerState>) => {
    pomodoroAlertedRef.current = false;
    setTimer((prev) => ({ ...prev, ...patch }));
  }, []);

  const startBlockTimer = useCallback(
    (params: {
      subjectId: string;
      topicId?: string;
      cycleBlockId?: string;
      studyType?: StudyType;
    }) => {
      pomodoroAlertedRef.current = false;
      const now = Date.now();
      setNowTick(now);
      setTimer((prev) => {
        const currentDelta =
          prev.isRunning && prev.startedAtMs
            ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000))
            : 0;
        const sameTarget =
          prev.subjectId === params.subjectId &&
          (params.cycleBlockId ? prev.cycleBlockId === params.cycleBlockId : true);

        return {
          ...prev,
          subjectId: params.subjectId,
          topicId: params.topicId ?? "",
          cycleBlockId: params.cycleBlockId ?? "",
          studyType: params.studyType ?? "theory",
          accumulatedSeconds: sameTarget
            ? prev.accumulatedSeconds + currentDelta
            : 0,
          isRunning: true,
          startedAtMs: now,
        };
      });
    },
    []
  );

  const recordStudySession = useCallback(
    async (input: RecordSessionInput) => {
      if (!activeExam) return;

      const safeDuration = Math.max(1, Math.round(input.durationSeconds));
      const safeAttempted = Math.max(0, Math.round(input.questionsAttempted));
      const safeCorrect = Math.min(
        safeAttempted,
        Math.max(0, Math.round(input.questionsCorrect))
      );

      const { error } = await supabase.from("study_sessions").insert({
        exam_id: activeExam.id,
        subject_id: input.subjectId,
        topic_id: input.topicId || null,
        cycle_block_id: input.cycleBlockId || null,
        study_type: input.studyType,
        duration_seconds: safeDuration,
        questions_attempted: safeAttempted,
        questions_correct: safeCorrect,
        questions_blank: input.questionsBlank ?? 0,
        notes: input.notes?.trim() || "",
      });

      if (error) throw new Error(error.message);

      // 1. Update cycle block completed_minutes if attached
      if (input.cycleBlockId) {
        const block = cycleBlocks.find((b) => b.id === input.cycleBlockId);
        if (block) {
          const addedMin = Math.max(1, Math.round(safeDuration / 60));
          await supabase
            .from("cycle_blocks")
            .update({
              completed_minutes: block.completed_minutes + addedMin,
            })
            .eq("id", block.id);
        }
      }

      // 2. Update topic statistics & checkboxes if attached
      if (input.topicId) {
        const topic = topics.find((t) => t.id === input.topicId);
        if (topic) {
          await supabase
            .from("topics")
            .update({
              questions_attempted: topic.questions_attempted + safeAttempted,
              questions_correct: topic.questions_correct + safeCorrect,
              theory_done: input.markTheoryDone
                ? true
                : topic.theory_done,
              review_done: input.markReviewDone
                ? true
                : topic.review_done,
              questions_done:
                input.markQuestionsDone || safeAttempted > 0
                  ? true
                  : topic.questions_done,
            })
            .eq("id", topic.id);
        }
      }

      resetTimer();
      await loadExamDetails(activeExam.id);
    },
    [activeExam, supabase, cycleBlocks, topics, resetTimer, loadExamDetails]
  );

  const value: StudyContextValue = {
    userEmail,
    loading,
    clientNow,
    exams,
    activeExam,
    subjects,
    topics,
    activeCycle,
    cycleBlocks,
    sessions,
    summaries,
    flashcards,
    geminiApiKey,
    setGeminiApiKey,
    deepseekApiKey,
    setDeepseekApiKey,
    aiProvider,
    setAiProvider,
    selectExam,
    refreshData,
    createExam,
    deleteExam,
    createStarterExamTemplate,
    timer,
    elapsedSeconds,
    toggleTimer,
    pauseTimer,
    resetTimer,
    updateTimerConfig,
    startBlockTimer,
    recordStudySession,
  };

  return (
    <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
  );
}

export function useStudy() {
  const context = useContext(StudyContext);
  if (!context) {
    throw new Error("useStudy deve ser utilizado dentro de StudyProvider.");
  }
  return context;
}

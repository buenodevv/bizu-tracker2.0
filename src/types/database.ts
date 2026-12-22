export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      cycle_blocks: {
        Row: {
          completed_minutes: number;
          created_at: string;
          cycle_id: string;
          focus_hint: string;
          id: string;
          order_index: number;
          subject_id: string;
          target_minutes: number;
          topic_ids: string[];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          completed_minutes?: number;
          created_at?: string;
          cycle_id: string;
          focus_hint?: string;
          id?: string;
          order_index?: number;
          subject_id: string;
          target_minutes?: number;
          topic_ids?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          completed_minutes?: number;
          created_at?: string;
          cycle_id?: string;
          focus_hint?: string;
          id?: string;
          order_index?: number;
          subject_id?: string;
          target_minutes?: number;
          topic_ids?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cycle_blocks_cycle_id_fkey";
            columns: ["cycle_id"];
            isOneToOne: false;
            referencedRelation: "study_cycles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cycle_blocks_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      exams: {
        Row: {
          created_at: string;
          exam_board: string;
          exam_date: string | null;
          id: string;
          is_active: boolean;
          position: string;
          scoring_system: string;
          title: string;
          updated_at: string;
          user_id: string;
          weekly_hours_goal: number;
        };
        Insert: {
          created_at?: string;
          exam_board?: string;
          exam_date?: string | null;
          id?: string;
          is_active?: boolean;
          position?: string;
          scoring_system?: string;
          title: string;
          updated_at?: string;
          user_id?: string;
          weekly_hours_goal?: number;
        };
        Update: {
          created_at?: string;
          exam_board?: string;
          exam_date?: string | null;
          id?: string;
          is_active?: boolean;
          position?: string;
          scoring_system?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
          weekly_hours_goal?: number;
        };
        Relationships: [];
      };
      flashcards: {
        Row: {
          back: string;
          created_at: string;
          ease_factor: number;
          exam_id: string | null;
          front: string;
          id: string;
          interval_days: number;
          last_rating: number | null;
          last_reviewed_at: string | null;
          next_review_at: string;
          question_summary_id: string | null;
          repetitions: number;
          subject_id: string;
          topic_id: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          back: string;
          created_at?: string;
          ease_factor?: number;
          exam_id?: string | null;
          front: string;
          id?: string;
          interval_days?: number;
          last_rating?: number | null;
          last_reviewed_at?: string | null;
          next_review_at?: string;
          question_summary_id?: string | null;
          repetitions?: number;
          subject_id: string;
          topic_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          back?: string;
          created_at?: string;
          ease_factor?: number;
          exam_id?: string | null;
          front?: string;
          id?: string;
          interval_days?: number;
          last_rating?: number | null;
          last_reviewed_at?: string | null;
          next_review_at?: string;
          question_summary_id?: string | null;
          repetitions?: number;
          subject_id?: string;
          topic_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flashcards_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_question_summary_id_fkey";
            columns: ["question_summary_id"];
            isOneToOne: false;
            referencedRelation: "question_summaries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      question_summaries: {
        Row: {
          bizu_summary: string;
          created_at: string;
          error_reason: string;
          exam_board: string;
          exam_id: string | null;
          id: string;
          key_rule: string;
          mastered: boolean;
          question_statement: string;
          review_count: number;
          subject_id: string;
          topic_id: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          bizu_summary: string;
          created_at?: string;
          error_reason?: string;
          exam_board?: string;
          exam_id?: string | null;
          id?: string;
          key_rule?: string;
          mastered?: boolean;
          question_statement: string;
          review_count?: number;
          subject_id: string;
          topic_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          bizu_summary?: string;
          created_at?: string;
          error_reason?: string;
          exam_board?: string;
          exam_id?: string | null;
          id?: string;
          key_rule?: string;
          mastered?: boolean;
          question_statement?: string;
          review_count?: number;
          subject_id?: string;
          topic_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_summaries_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_summaries_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_summaries_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      study_cycles: {
        Row: {
          block_duration_minutes: number;
          created_at: string;
          current_round: number;
          exam_id: string;
          id: string;
          is_active: boolean;
          name: string;
          updated_at: string;
          user_id: string;
          weekly_hours_goal: number;
        };
        Insert: {
          block_duration_minutes?: number;
          created_at?: string;
          current_round?: number;
          exam_id: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          updated_at?: string;
          user_id?: string;
          weekly_hours_goal?: number;
        };
        Update: {
          block_duration_minutes?: number;
          created_at?: string;
          current_round?: number;
          exam_id?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          updated_at?: string;
          user_id?: string;
          weekly_hours_goal?: number;
        };
        Relationships: [
          {
            foreignKeyName: "study_cycles_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
        ];
      };
      study_sessions: {
        Row: {
          created_at: string;
          cycle_block_id: string | null;
          duration_seconds: number;
          exam_id: string | null;
          id: string;
          notes: string;
          questions_attempted: number;
          questions_blank: number;
          questions_correct: number;
          studied_at: string;
          study_type: string;
          subject_id: string;
          topic_id: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          cycle_block_id?: string | null;
          duration_seconds: number;
          exam_id?: string | null;
          id?: string;
          notes?: string;
          questions_attempted?: number;
          questions_blank?: number;
          questions_correct?: number;
          studied_at?: string;
          study_type?: string;
          subject_id: string;
          topic_id?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          cycle_block_id?: string | null;
          duration_seconds?: number;
          exam_id?: string | null;
          id?: string;
          notes?: string;
          questions_attempted?: number;
          questions_blank?: number;
          questions_correct?: number;
          studied_at?: string;
          study_type?: string;
          subject_id?: string;
          topic_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_sessions_cycle_block_id_fkey";
            columns: ["cycle_block_id"];
            isOneToOne: false;
            referencedRelation: "cycle_blocks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "study_sessions_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "study_sessions_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "study_sessions_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          color: string;
          created_at: string;
          exam_id: string;
          id: string;
          name: string;
          order_index: number;
          proficiency_level: number;
          questions_count: number;
          updated_at: string;
          user_id: string;
          weight: number;
        };
        Insert: {
          color?: string;
          created_at?: string;
          exam_id: string;
          id?: string;
          name: string;
          order_index?: number;
          proficiency_level?: number;
          questions_count?: number;
          updated_at?: string;
          user_id?: string;
          weight?: number;
        };
        Update: {
          color?: string;
          created_at?: string;
          exam_id?: string;
          id?: string;
          name?: string;
          order_index?: number;
          proficiency_level?: number;
          questions_count?: number;
          updated_at?: string;
          user_id?: string;
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
        ];
      };
      topics: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          importance: number;
          notes: string;
          order_index: number;
          questions_attempted: number;
          questions_correct: number;
          questions_done: boolean;
          review_done: boolean;
          subject_id: string;
          theory_done: boolean;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          code?: string;
          created_at?: string;
          id?: string;
          importance?: number;
          notes?: string;
          order_index?: number;
          questions_attempted?: number;
          questions_correct?: number;
          questions_done?: boolean;
          review_done?: boolean;
          subject_id: string;
          theory_done?: boolean;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          importance?: number;
          notes?: string;
          order_index?: number;
          questions_attempted?: number;
          questions_correct?: number;
          questions_done?: boolean;
          review_done?: boolean;
          subject_id?: string;
          theory_done?: boolean;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "topics_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Exam = Database["public"]["Tables"]["exams"]["Row"];
export type Subject = Database["public"]["Tables"]["subjects"]["Row"];
export type Topic = Database["public"]["Tables"]["topics"]["Row"];
export type StudyCycle = Database["public"]["Tables"]["study_cycles"]["Row"];
export type CycleBlock = Database["public"]["Tables"]["cycle_blocks"]["Row"];
export type StudySession = Database["public"]["Tables"]["study_sessions"]["Row"];
export type QuestionSummary = Database["public"]["Tables"]["question_summaries"]["Row"];
export type Flashcard = Database["public"]["Tables"]["flashcards"]["Row"];

export type StudyType = "theory" | "questions" | "review" | "flashcards" | "simulado";
export type ErrorReason = "theory_gap" | "trap" | "law_text" | "jurisprudence" | "attention";
export type ScoringSystem = "multiple_choice" | "right_minus_wrong";

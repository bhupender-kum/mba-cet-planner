import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, Clock, Calendar as CalendarIcon, Target, BookOpen,
  CheckSquare, FileSpreadsheet, RotateCcw, BarChart3, Settings as SettingsIcon,
  Play, Pause, CheckCircle2, AlertCircle, ChevronRight, ChevronLeft, Plus,
  Trash2, Edit3, Download, Upload, Moon, Sun, Award, Flame, Sparkles,
  Database, LogIn, LogOut, Bell, Search, Filter, ArrowRight, RefreshCw,
  Copy, Check, Info, Layers, Compass, GraduationCap, Menu, X
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, AreaChart, Area, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar, Cell
} from 'recharts';

// ============================================================================
// 1. COMPLETE SQL SCHEMA, ENV & README ASSETS (EXPORTABLE IN APP)
// ============================================================================
const SUPABASE_SQL_SCHEMA = `-- MBA CET 2027 – Study Planner: Complete PostgreSQL / Supabase Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  full_name TEXT DEFAULT 'MBA CET Aspirant',
  prep_level TEXT DEFAULT 'Beginner',
  math_level TEXT DEFAULT 'Average',
  english_level TEXT DEFAULT 'Average',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. User Settings Table
CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  work_start TEXT DEFAULT '09:00',
  work_end TEXT DEFAULT '19:00',
  study_start_time TEXT DEFAULT '20:15',
  daily_study_minutes INT DEFAULT 180,
  attempt1_window_start DATE DEFAULT '2027-01-28',
  attempt1_window_end DATE DEFAULT '2027-01-30',
  attempt1_confirmed_date DATE,
  attempt2_window_start DATE DEFAULT '2027-04-01',
  attempt2_window_end DATE DEFAULT '2027-04-03',
  attempt2_confirmed_date DATE,
  exam_pattern JSONB DEFAULT '{"LR": 60, "AR": 10, "QA": 40, "VARC": 40, "total": 150, "duration": 120, "negativeMarking": false}'::jsonb,
  revision_intervals INT[] DEFAULT ARRAY[1, 3, 7, 14],
  performance_targets JSONB DEFAULT '[{"stage":"Baseline Diagnostic","min":0,"max":0},{"stage":"End of Week 2","min":70,"max":85},{"stage":"End of Week 4","min":90,"max":105},{"stage":"Week 5","min":105,"max":115},{"stage":"Final Preparation","min":115,"max":125}]'::jsonb,
  timetable_blocks JSONB,
  app_state_snapshot JSONB,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add snapshot column if user_settings table already exists
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS app_state_snapshot JSONB;

-- 3. Study Attempts
CREATE TABLE IF NOT EXISTS public.study_attempts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  attempt_number INT NOT NULL CHECK (attempt_number IN (1, 2)),
  title TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Study Schedule (Date-wise plan for Attempt 1 & Attempt 2)
CREATE TABLE IF NOT EXISTS public.study_schedule (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  attempt_number INT NOT NULL CHECK (attempt_number IN (1, 2)),
  scheduled_date DATE NOT NULL,
  original_date DATE NOT NULL,
  week_label TEXT,
  phase_label TEXT,
  lr_topic TEXT,
  qa_topic TEXT,
  varc_topic TEXT,
  ar_topic TEXT,
  revision_focus TEXT,
  activity_type TEXT DEFAULT 'Study',
  expected_minutes INT DEFAULT 180,
  status TEXT DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Pending')),
  rescheduled_count INT DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Study Sessions (Daily evening block logs)
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  session_date DATE NOT NULL,
  block_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT,
  learning_objective TEXT,
  planned_questions INT DEFAULT 15,
  scheduled_start TEXT,
  scheduled_end TEXT,
  planned_minutes INT NOT NULL,
  actual_seconds INT DEFAULT 0,
  status TEXT DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Pending')),
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Syllabus Topics & Progress
CREATE TABLE IF NOT EXISTS public.topic_progress (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  topic_code TEXT NOT NULL,
  section TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  status TEXT DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'In Progress', 'Completed', 'Needs Revision')),
  date_started DATE,
  date_completed DATE,
  confidence INT DEFAULT 1 CHECK (confidence BETWEEN 1 AND 5),
  questions_practised INT DEFAULT 0,
  accuracy_pct NUMERIC(5,2) DEFAULT 0,
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, topic_code)
);

-- 7. Practice Records
CREATE TABLE IF NOT EXISTS public.practice_records (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  practice_date DATE NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  attempted INT NOT NULL,
  correct INT NOT NULL,
  incorrect INT NOT NULL,
  unanswered INT DEFAULT 0,
  time_taken_minutes INT NOT NULL,
  accuracy_pct NUMERIC(5,2) GENERATED ALWAYS AS (
    CASE WHEN attempted > 0 THEN ROUND((correct::numeric / attempted::numeric) * 100, 2) ELSE 0 END
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Mock Tests
CREATE TABLE IF NOT EXISTS public.mock_tests (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  attempt_number INT DEFAULT 1,
  mock_name TEXT NOT NULL,
  test_date DATE NOT NULL,
  time_taken_minutes INT DEFAULT 120,
  lr_score INT DEFAULT 0,
  ar_score INT DEFAULT 0,
  qa_score INT DEFAULT 0,
  varc_score INT DEFAULT 0,
  total_score INT GENERATED ALWAYS AS (lr_score + ar_score + qa_score + varc_score) STORED,
  attempted INT DEFAULT 0,
  correct INT DEFAULT 0,
  incorrect INT DEFAULT 0,
  unanswered INT DEFAULT 0,
  strongest_topics TEXT,
  weakest_topics TEXT,
  mistakes_made TEXT,
  topics_to_revise TEXT,
  action_plan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Revision Schedule (Spaced Repetition)
CREATE TABLE IF NOT EXISTS public.revision_schedule (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  section TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  revision_round INT NOT NULL,
  interval_days INT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Completed')),
  completed_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS) on ALL user tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_schedule ENABLE ROW LEVEL SECURITY;

-- Drop existing policies safely so script can be re-run idempotently
DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users manage own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users manage own attempts" ON public.study_attempts;
DROP POLICY IF EXISTS "Users manage own schedule" ON public.study_schedule;
DROP POLICY IF EXISTS "Users manage own sessions" ON public.study_sessions;
DROP POLICY IF EXISTS "Users manage own topic progress" ON public.topic_progress;
DROP POLICY IF EXISTS "Users manage own practice" ON public.practice_records;
DROP POLICY IF EXISTS "Users manage own mocks" ON public.mock_tests;
DROP POLICY IF EXISTS "Users manage own revisions" ON public.revision_schedule;

-- RLS Policies (Users can only CRUD their own records)
CREATE POLICY "Users manage own profile" ON public.profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Users manage own settings" ON public.user_settings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own attempts" ON public.study_attempts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own schedule" ON public.study_schedule FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own sessions" ON public.study_sessions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own topic progress" ON public.topic_progress FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own practice" ON public.practice_records FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own mocks" ON public.mock_tests FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own revisions" ON public.revision_schedule FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Indexes for fast date queries
CREATE INDEX IF NOT EXISTS idx_schedule_user_date ON public.study_schedule(user_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON public.study_sessions(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_practice_user_date ON public.practice_records(user_id, practice_date);
CREATE INDEX IF NOT EXISTS idx_revision_user_due ON public.revision_schedule(user_id, due_date);
`;

const ENV_EXAMPLE_CONTENT = `# .env.example
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key-here
`;

const README_CONTENT = `# MBA CET 2027 – Personal Study Planner & Smart Progress Tracker

A full-stack, mobile-responsive PWA built for **MAH MBA/MMS CET 2027** aspirants preparing alongside a full-time job (9:00 AM – 7:00 PM) with a focused **3-hour evening study routine (8:15 PM – 11:30 PM)**.

## Features
- **Dual-Attempt Roadmap**:
  - **Attempt 1 (Jan 28–30, 2027)**: Complete 42-day syllabus & mock plan (Dec 17, 2026 – Jan 27, 2027).
  - **Attempt 2 (Apr 1–3, 2027)**: Distinct 59-day score-booster, speed & accuracy, and mock-intensive plan (Feb 1 – Mar 31, 2027).
- **Interactive Evening Study Timer**: Live countdown/stopwatch across 5 study blocks + 3 micro-breaks.
- **Smart Rescheduler**: Automatically queues missed topics without overloading the next day.
- **Spaced Repetition Engine**: Auto-schedules +1d, +3d, +7d, and +14d revisions upon topic completion.
- **Mock Test & Practice Analytics**: Track scores out of 150 (LR 60, AR 10, QA 40, VARC 40) against milestone targets.

## Local Setup
1. Clone the repository and install dependencies:
   \`\`\`bash
   npm install
   \`\`\`
2. Copy \`.env.example\` to \`.env\` and add your Supabase credentials.
3. Run \`schema.sql\` in your Supabase SQL Editor.
4. Start the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

## Netlify Deployment
1. Push your repository to GitHub.
2. Import the repository in Netlify.
3. Build command: \`npm run build\` | Publish directory: \`dist\`.
4. Add \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_ANON_KEY\` in Netlify Environment Variables.
`;

// ============================================================================
// 2. CURRICULUM & DATE-WISE SCHEDULE GENERATORS (ATTEMPT 1 & ATTEMPT 2)
// ============================================================================

const INITIAL_SYLLABUS = [
  // Logical Reasoning (13)
  { code: 'LR-01', section: 'Logical Reasoning', name: 'Series and Patterns' },
  { code: 'LR-02', section: 'Logical Reasoning', name: 'Coding and Decoding' },
  { code: 'LR-03', section: 'Logical Reasoning', name: 'Blood Relations' },
  { code: 'LR-04', section: 'Logical Reasoning', name: 'Direction and Distance' },
  { code: 'LR-05', section: 'Logical Reasoning', name: 'Ranking' },
  { code: 'LR-06', section: 'Logical Reasoning', name: 'Seating Arrangements' },
  { code: 'LR-07', section: 'Logical Reasoning', name: 'Puzzles' },
  { code: 'LR-08', section: 'Logical Reasoning', name: 'Syllogisms' },
  { code: 'LR-09', section: 'Logical Reasoning', name: 'Statement and Conclusion' },
  { code: 'LR-10', section: 'Logical Reasoning', name: 'Assumptions and Inferences' },
  { code: 'LR-11', section: 'Logical Reasoning', name: 'Cause and Effect' },
  { code: 'LR-12', section: 'Logical Reasoning', name: 'Data Sufficiency' },
  { code: 'LR-13', section: 'Logical Reasoning', name: 'Input and Output' },

  // Abstract Reasoning (9)
  { code: 'AR-01', section: 'Abstract Reasoning', name: 'Figure Series' },
  { code: 'AR-02', section: 'Abstract Reasoning', name: 'Odd One Out' },
  { code: 'AR-03', section: 'Abstract Reasoning', name: 'Figure Analogy' },
  { code: 'AR-04', section: 'Abstract Reasoning', name: 'Figure Completion' },
  { code: 'AR-05', section: 'Abstract Reasoning', name: 'Mirror Images' },
  { code: 'AR-06', section: 'Abstract Reasoning', name: 'Water Images' },
  { code: 'AR-07', section: 'Abstract Reasoning', name: 'Classification' },
  { code: 'AR-08', section: 'Abstract Reasoning', name: 'Embedded Figures' },
  { code: 'AR-09', section: 'Abstract Reasoning', name: 'Non-Verbal Sequences' },

  // Quantitative Aptitude (20)
  { code: 'QA-01', section: 'Quantitative Aptitude', name: 'Number System' },
  { code: 'QA-02', section: 'Quantitative Aptitude', name: 'Simplification' },
  { code: 'QA-03', section: 'Quantitative Aptitude', name: 'Fractions and Decimals' },
  { code: 'QA-04', section: 'Quantitative Aptitude', name: 'Percentages' },
  { code: 'QA-05', section: 'Quantitative Aptitude', name: 'Ratio and Proportion' },
  { code: 'QA-06', section: 'Quantitative Aptitude', name: 'Average' },
  { code: 'QA-07', section: 'Quantitative Aptitude', name: 'Profit and Loss' },
  { code: 'QA-08', section: 'Quantitative Aptitude', name: 'Discount' },
  { code: 'QA-09', section: 'Quantitative Aptitude', name: 'Simple Interest' },
  { code: 'QA-10', section: 'Quantitative Aptitude', name: 'Compound Interest' },
  { code: 'QA-11', section: 'Quantitative Aptitude', name: 'Time and Work' },
  { code: 'QA-12', section: 'Quantitative Aptitude', name: 'Speed, Time and Distance' },
  { code: 'QA-13', section: 'Quantitative Aptitude', name: 'Mixtures and Alligation' },
  { code: 'QA-14', section: 'Quantitative Aptitude', name: 'Partnership' },
  { code: 'QA-15', section: 'Quantitative Aptitude', name: 'Problems on Ages' },
  { code: 'QA-16', section: 'Quantitative Aptitude', name: 'Probability' },
  { code: 'QA-17', section: 'Quantitative Aptitude', name: 'Permutation and Combination' },
  { code: 'QA-18', section: 'Quantitative Aptitude', name: 'Data Interpretation' },
  { code: 'QA-19', section: 'Quantitative Aptitude', name: 'Geometry' },
  { code: 'QA-20', section: 'Quantitative Aptitude', name: 'Mensuration' },

  // Verbal Ability & Reading Comprehension (13)
  { code: 'VA-01', section: 'Verbal Ability & RC', name: 'Reading Comprehension' },
  { code: 'VA-02', section: 'Verbal Ability & RC', name: 'Vocabulary' },
  { code: 'VA-03', section: 'Verbal Ability & RC', name: 'Synonyms and Antonyms' },
  { code: 'VA-04', section: 'Verbal Ability & RC', name: 'Sentence Correction' },
  { code: 'VA-05', section: 'Verbal Ability & RC', name: 'Error Spotting' },
  { code: 'VA-06', section: 'Verbal Ability & RC', name: 'Fill in the Blanks' },
  { code: 'VA-07', section: 'Verbal Ability & RC', name: 'Para Jumbles' },
  { code: 'VA-08', section: 'Verbal Ability & RC', name: 'Sentence Completion' },
  { code: 'VA-09', section: 'Verbal Ability & RC', name: 'Grammar and Tenses' },
  { code: 'VA-10', section: 'Verbal Ability & RC', name: 'Articles and Prepositions' },
  { code: 'VA-11', section: 'Verbal Ability & RC', name: 'Subject-Verb Agreement' },
  { code: 'VA-12', section: 'Verbal Ability & RC', name: 'Idioms and Phrases' },
  { code: 'VA-13', section: 'Verbal Ability & RC', name: 'Sentence Improvement' },
];

const DEFAULT_TIMETABLE_BLOCKS = [
  { id: 'b1', start: '20:15', end: '21:05', subject: 'Logical Reasoning', duration: 50, isBreak: false, plannedQuestions: 20, objective: 'Master pattern recognition & puzzle accuracy' },
  { id: 'brk1', start: '21:05', end: '21:10', subject: 'Micro Break', duration: 5, isBreak: true, plannedQuestions: 0, objective: 'Hydrate, stretch eyes & reset focus' },
  { id: 'b2', start: '21:10', end: '22:00', subject: 'Quantitative Aptitude', duration: 50, isBreak: false, plannedQuestions: 15, objective: 'Build calculation speed & concept clarity' },
  { id: 'brk2', start: '22:00', end: '22:05', subject: 'Micro Break', duration: 5, isBreak: true, plannedQuestions: 0, objective: 'Deep breathing & posture reset' },
  { id: 'b3', start: '22:05', end: '22:40', subject: 'Verbal Ability & RC', duration: 35, isBreak: false, plannedQuestions: 15, objective: 'Improve reading speed & grammar precision' },
  { id: 'b4', start: '22:40', end: '23:00', subject: 'Abstract Reasoning', duration: 20, isBreak: false, plannedQuestions: 15, objective: 'Visual logic & rapid elimination drills' },
  { id: 'brk3', start: '23:00', end: '23:05', subject: 'Micro Break', duration: 5, isBreak: true, plannedQuestions: 0, objective: 'Prepare error log & summary sheet' },
  { id: 'b5', start: '23:05', end: '23:30', subject: 'Revision & Error Analysis', duration: 25, isBreak: false, plannedQuestions: 10, objective: 'Log mistakes, formulas & spaced revisions' },
];

function addDaysStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split('T')[0];
}

function generateAttempt1Schedule() {
  const rawPlan = [
    // WEEK 1: Foundation Building (Dec 17 - Dec 23)
    { date: '2026-12-17', week: 'Week 1', phase: 'Foundation Building', lr: 'Series and Patterns', qa: 'Number System', varc: 'Parts of Speech', ar: 'Figure Series', rev: 'Daily Error Log & Formula Sheet', type: 'Study' },
    { date: '2026-12-18', week: 'Week 1', phase: 'Foundation Building', lr: 'Coding and Decoding', qa: 'Simplification', varc: 'Tenses', ar: 'Odd One Out', rev: 'Series & Number System Quick Recap', type: 'Study' },
    { date: '2026-12-19', week: 'Week 1', phase: 'Foundation Building', lr: 'Blood Relations', qa: 'Fractions and Decimals', varc: 'Vocabulary Basics', ar: 'Figure Analogy', rev: 'Speed Math Tables & Roots', type: 'Study' },
    { date: '2026-12-20', week: 'Week 1', phase: 'Foundation Building', lr: 'Direction and Distance', qa: 'Percentages – Basics', varc: 'Grammar Fundamentals', ar: 'Figure Completion', rev: 'Fraction-to-Percentage Conversions', type: 'Study' },
    { date: '2026-12-21', week: 'Week 1', phase: 'Foundation Building', lr: 'Ranking and Order', qa: 'Percentage Applications', varc: 'Reading Comprehension Practice', ar: 'Figure Series & Odd One Out Drill', rev: 'Blood Relations & Percentage Errors', type: 'Study' },
    { date: '2026-12-22', week: 'Week 1', phase: 'Foundation Building', lr: 'Linear Arrangements', qa: 'Ratio and Proportion', varc: 'Grammar & Vocabulary Consolidation', ar: 'Figure Analogy & Completion Drill', rev: 'Week 1 Formula Consolidation', type: 'Study' },
    { date: '2026-12-23', week: 'Week 1', phase: 'Foundation Building', lr: 'Weekly Revision & Practice Test (LR)', qa: 'Weekly Revision & Practice (QA)', varc: 'Weekly RC & Grammar Drill', ar: 'Weekly Visual Drill', rev: 'Week 1 Cumulative Error Analysis', type: 'Revision & Test' },

    // WEEK 2: Core Topics (Dec 24 - Dec 30)
    { date: '2026-12-24', week: 'Week 2', phase: 'Core Topics', lr: 'Linear Seating Arrangements', qa: 'Average', varc: 'Sentence Correction', ar: 'Mirror Images', rev: 'Week 1 Pending Error Review', type: 'Study' },
    { date: '2026-12-25', week: 'Week 2', phase: 'Core Topics', lr: 'Circular Arrangements', qa: 'Profit and Loss', varc: 'Fill in the Blanks', ar: 'Water Images', rev: 'Profit/Loss & Seating Rules', type: 'Study' },
    { date: '2026-12-26', week: 'Week 2', phase: 'Core Topics', lr: 'Syllogisms', qa: 'Discount', varc: 'Synonyms and Antonyms', ar: 'Figure Classification', rev: 'Syllogism Venn Diagram Rules', type: 'Study' },
    { date: '2026-12-27', week: 'Week 2', phase: 'Core Topics', lr: 'Basic Puzzles', qa: 'Simple Interest', varc: 'Reading Comprehension', ar: 'Embedded Figures', rev: 'SI & Discount Shortcut Review', type: 'Study' },
    { date: '2026-12-28', week: 'Week 2', phase: 'Core Topics', lr: 'Floor and Grouping Puzzles', qa: 'Compound Interest', varc: 'Sentence Correction & FIB', ar: 'Mirror & Water Image Speed Drill', rev: 'CI Tree Method & Puzzle Steps', type: 'Study' },
    { date: '2026-12-29', week: 'Week 2', phase: 'Core Topics', lr: 'Statement and Conclusion', qa: 'Time and Work', varc: 'Reading Comprehension & Vocab', ar: 'Classification & Embedded Figures', rev: 'Time & Work LCM Method Recap', type: 'Study' },
    { date: '2026-12-30', week: 'Week 2', phase: 'Core Topics', lr: 'Weekly Revision (LR Core)', qa: 'Weekly Revision (QA Core)', varc: 'Weekly Verbal Revision', ar: 'Weekly Abstract Revision', rev: 'Target Check: 70–85 Readiness Audit', type: 'Revision & Test' },

    // WEEK 3: Intermediate Practice (Dec 31 - Jan 6)
    { date: '2026-12-31', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Statement and Inference', qa: 'Speed, Time and Distance', varc: 'Para Jumbles', ar: 'Figure Patterns', rev: 'STD Formulas & Critical Reasoning', type: 'Study' },
    { date: '2027-01-01', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Data Sufficiency', qa: 'Mixtures and Alligation', varc: 'Sentence Completion', ar: 'Embedded Figures', rev: 'Alligation Cross Rule & DS Traps', type: 'Study' },
    { date: '2027-01-02', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Input and Output', qa: 'Problems on Ages', varc: 'Idioms and Phrases', ar: 'Non-Verbal Sequences', rev: 'Machine Input Step Shortcuts', type: 'Study' },
    { date: '2027-01-03', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Complex Puzzles', qa: 'Partnership', varc: 'Reading Comprehension', ar: 'Figure Patterns & Sequences', rev: 'Puzzle Elimination Techniques', type: 'Study' },
    { date: '2027-01-04', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Assumptions and Arguments', qa: 'Probability', varc: 'Para Jumbles & Idioms', ar: 'Mixed Non-Verbal Drill', rev: 'Probability Cases & Verbal Logic', type: 'Study' },
    { date: '2027-01-05', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Mixed Verbal Reasoning', qa: 'Permutation and Combination', varc: 'Sentence Completion & RC', ar: 'Timed Abstract Set (20 Qs)', rev: 'PnC Selection vs Arrangement', type: 'Study' },
    { date: '2027-01-06', week: 'Week 3', phase: 'Intermediate Practice', lr: 'Weekly Revision (Intermediate LR)', qa: 'Weekly Revision (Intermediate QA)', varc: 'Weekly VARC Consolidation', ar: 'Weekly AR Speed Recap', rev: 'Week 3 Error Log & Formula Drill', type: 'Revision & Test' },

    // WEEK 4: Advanced Practice & Sectional Tests (Jan 7 - Jan 13)
    { date: '2027-01-07', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Timed Puzzles', qa: 'Data Interpretation Tables', varc: 'Grammar Revision', ar: 'Mixed Figure Practice', rev: 'DI Approximation & Puzzle Timing', type: 'Study' },
    { date: '2027-01-08', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Seating Arrangements (Advanced)', qa: 'Bar Charts', varc: 'Reading Comprehension', ar: 'Timed Sectional Test (AR)', rev: 'Bar Chart Ratio Shortcuts', type: 'Study' },
    { date: '2027-01-09', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Syllogisms (Possibility Cases)', qa: 'Line Charts', varc: 'Vocabulary Revision', ar: 'Mixed Figure Practice', rev: 'Root Words & High-Frequency Vocab', type: 'Study' },
    { date: '2027-01-10', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Data Sufficiency (Timed)', qa: 'Pie Charts', varc: 'Timed Practice (VARC)', ar: 'Timed Sectional Test (AR)', rev: 'Degree-to-Percentage Pie Conversions', type: 'Study' },
    { date: '2027-01-11', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Statement-Based Reasoning', qa: 'Geometry', varc: 'Grammar & RC Mixed Set', ar: 'Visual Series Speed Drill', rev: 'Triangle & Circle Theorems', type: 'Study' },
    { date: '2027-01-12', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'Mixed Reasoning', qa: 'Mensuration', varc: 'Timed Verbal Sectional', ar: 'Abstract Error Review', rev: '2D/3D Mensuration Formulas', type: 'Study' },
    { date: '2027-01-13', week: 'Week 4', phase: 'Advanced Practice & Sectionals', lr: 'LR Sectional Test', qa: 'Mixed Arithmetic & QA Sectional Test', varc: 'VARC Sectional Review', ar: 'Full AR Drill', rev: 'Identify Top 3 Weakest Topics per Section', type: 'Revision & Test' },

    // WEEK 5: Mock Tests and Improvement (Jan 14 - Jan 20)
    { date: '2027-01-14', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'Full Mock Test 1 (LR Section)', qa: 'Full Mock Test 1 (QA Section)', varc: 'Full Mock Test 1 (VARC)', ar: 'Full Mock Test 1 (AR)', rev: 'Detailed Mock 1 Analysis & Error Log', type: 'Mock Test' },
    { date: '2027-01-15', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'LR Weak-Topic Improvement Drill', qa: 'Mock 1 QA Mistake Re-solve', varc: 'RC Passage Speed Practice', ar: 'AR Missed Pattern Review', rev: 'Update LR Weak-Topic Checklist', type: 'Study' },
    { date: '2027-01-16', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'High-Speed Puzzle Set', qa: 'QA Weak-Topic Improvement Drill', varc: 'Grammar & Para Jumble Drill', ar: 'AR 10-Min Speed Set', rev: 'Arithmetic & DI Formula Recall', type: 'Study' },
    { date: '2027-01-17', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'Full Mock Test 2 (LR Section)', qa: 'Full Mock Test 2 (QA Section)', varc: 'Full Mock Test 2 (VARC)', ar: 'Full Mock Test 2 (AR)', rev: 'Detailed Mock 2 Analysis & Pacing Audit', type: 'Mock Test' },
    { date: '2027-01-18', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'Mock 2 LR Puzzle Re-attempt', qa: 'DI Calculation Speed Drill', varc: 'English Revision (Grammar + RC)', ar: 'Abstract Reasoning Revision', rev: 'Consolidate VARC & AR Shortcuts', type: 'Study' },
    { date: '2027-01-19', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'Full Mock Test 3 (LR Section)', qa: 'Full Mock Test 3 (QA Section)', varc: 'Full Mock Test 3 (VARC)', ar: 'Full Mock Test 3 (AR)', rev: 'Detailed Mock 3 Analysis (Target: 105–115)', type: 'Mock Test' },
    { date: '2027-01-20', week: 'Week 5', phase: 'Mock Tests & Improvement', lr: 'Weak-Topic Practice (LR)', qa: 'Formula Revision & Weak QA Practice', varc: 'Vocab & RC Error Review', ar: 'Visual Pattern Recap', rev: 'Week 5 Mock Comparison Review', type: 'Revision & Test' },

    // WEEK 6: Final Preparation (Jan 21 - Jan 27)
    { date: '2027-01-21', week: 'Week 6', phase: 'Final Preparation', lr: 'Full Mock Test 4 (LR)', qa: 'Full Mock Test 4 (QA)', varc: 'Full Mock Test 4 (VARC)', ar: 'Full Mock Test 4 (AR)', rev: 'Mock 4 Question Selection & Time Analysis', type: 'Mock Test' },
    { date: '2027-01-22', week: 'Week 6', phase: 'Final Preparation', lr: 'Logical Reasoning Complete Revision', qa: 'Mock 4 QA Error Fix', varc: 'Daily RC Warmup', ar: 'Abstract Reasoning Complete Revision', rev: 'LR + AR Speed Strategy Lock-in', type: 'Study' },
    { date: '2027-01-23', week: 'Week 6', phase: 'Final Preparation', lr: 'Full Mock Test 5 (LR)', qa: 'Full Mock Test 5 (QA)', varc: 'Full Mock Test 5 (VARC)', ar: 'Full Mock Test 5 (AR)', rev: 'Mock 5 Analysis & Section Order Test', type: 'Mock Test' },
    { date: '2027-01-24', week: 'Week 6', phase: 'Final Preparation', lr: '15-Min Puzzle Warmup', qa: 'Quantitative Aptitude Complete Revision', varc: 'English Complete Revision', ar: '10-Min AR Warmup', rev: 'QA + English Key Rules Checklist', type: 'Study' },
    { date: '2027-01-25', week: 'Week 6', phase: 'Final Preparation', lr: 'Full Mock Test 6 (LR)', qa: 'Full Mock Test 6 (QA)', varc: 'Full Mock Test 6 (VARC)', ar: 'Full Mock Test 6 (AR)', rev: 'Final Full Mock Analysis (Target: 115–125)', type: 'Mock Test' },
    { date: '2027-01-26', week: 'Week 6', phase: 'Final Preparation', lr: 'LR Shortcuts & Traps Revision', qa: 'All QA Formulas & Squares/Cubes', varc: 'Vocabulary & Grammar Flashcards', ar: 'AR Pattern Checklist', rev: 'Zero-Stress Formula & Vocab Sweep', type: 'Revision & Test' },
    { date: '2027-01-27', week: 'Week 6', phase: 'Final Preparation', lr: 'Light Warmup (10 Qs)', qa: 'Light Arithmetic Warmup (10 Qs)', varc: '1 Light RC Passage', ar: '5 Visual Puzzles', rev: 'Exam Day Strategy, Admit Card & Early Rest', type: 'Revision & Test' },
  ];

  return rawPlan.map((item, idx) => ({
    id: `att1-${idx + 1}`,
    attempt_number: 1,
    scheduled_date: item.date,
    original_date: item.date,
    week_label: item.week,
    phase_label: item.phase,
    lr_topic: item.lr,
    qa_topic: item.qa,
    varc_topic: item.varc,
    ar_topic: item.ar,
    revision_focus: item.rev,
    activity_type: item.type,
    expected_minutes: 180,
    status: 'Scheduled',
    rescheduled_count: 0,
    notes: ''
  }));
}

function generateAttempt2Schedule() {
  const rawPlan = [
    // WEEK 1: Performance Analysis & Foundation Repair (Feb 1 - Feb 7)
    { date: '2027-02-01', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Attempt 1 LR Section Autopsy', qa: 'Attempt 1 QA Section Autopsy', varc: 'Attempt 1 VARC Error Review', ar: 'Attempt 1 AR Speed Audit', rev: 'Document Top Weaknesses from Attempt 1', type: 'Analysis' },
    { date: '2027-02-02', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Critical Reasoning & Syllogism Repair', qa: 'Rebuild Weak Arithmetic: Percentages & Ratios', varc: 'RC Inference & Tone Accuracy', ar: 'Figure Series & Analogy Repair', rev: 'Error-Log Mistake Categorization', type: 'Study' },
    { date: '2027-02-03', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Linear & Circular Seating Revision', qa: 'Rebuild Weak Arithmetic: Profit/Loss & SI/CI', varc: 'Grammar Error Spotting Repair', ar: 'Odd One Out & Classification Drill', rev: 'Arithmetic Concept Flashcards', type: 'Study' },
    { date: '2027-02-04', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Floor & Scheduling Puzzles Revision', qa: 'Rebuild Weak Arithmetic: Time, Work & STD', varc: 'Reading Comprehension Timed Passages', ar: 'Mirror & Water Images Speed Drill', rev: 'Puzzle Variable Mapping Techniques', type: 'Study' },
    { date: '2027-02-05', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Input-Output & Data Sufficiency Repair', qa: 'Number System & Simplification Speed', varc: 'Para Jumbles & Connectors', ar: 'Embedded Figures & Completion', rev: 'DS Sufficiency Checklist', type: 'Study' },
    { date: '2027-02-06', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Mixed LR Foundation Consolidation', qa: 'Mixed Arithmetic Foundation Set', varc: 'Vocab & Contextual Usage', ar: 'Non-Verbal Sequences Practice', rev: 'Diagnostic Mock Readiness Prep', type: 'Study' },
    { date: '2027-02-07', week: 'Week 1', phase: 'Performance Analysis & Foundation Repair', lr: 'Attempt 2 Diagnostic Mock (LR)', qa: 'Attempt 2 Diagnostic Mock (QA)', varc: 'Attempt 2 Diagnostic Mock (VARC)', ar: 'Attempt 2 Diagnostic Mock (AR)', rev: 'Diagnostic Mock Baseline Analysis', type: 'Mock Test' },

    // WEEK 2: Concept Strengthening and Practice (Feb 8 - Feb 14)
    { date: '2027-02-08', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Seating Arrangements (Multi-Variable)', qa: 'Percentages (Advanced Applications)', varc: 'Reading Comprehension (2 Passages)', ar: 'Figure Series (Complex Rotations)', rev: 'Percentage & Seating Speed Notes', type: 'Study' },
    { date: '2027-02-09', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Puzzles (Matrix & Grid)', qa: 'Ratio and Proportion (Partnerships/Mixtures)', varc: 'Grammar (Modifiers & Parallelism)', ar: 'Figure Analogy Drill', rev: 'Grammar Rulebook Update', type: 'Study' },
    { date: '2027-02-10', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Attempt 2 Mock Test 1 (LR)', qa: 'Attempt 2 Mock Test 1 (QA)', varc: 'Attempt 2 Mock Test 1 (VARC)', ar: 'Attempt 2 Mock Test 1 (AR)', rev: 'Mock Test 1 Detailed Analysis', type: 'Mock Test' },
    { date: '2027-02-11', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Syllogisms (Reverse & Coded)', qa: 'Average & Weighted Average', varc: 'Para Jumbles (5-Sentence Sets)', ar: 'Classification (4-Element Logic)', rev: 'Mock 1 Incorrect Question Re-solve', type: 'Study' },
    { date: '2027-02-12', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Coding and Decoding (New Pattern)', qa: 'Profit and Loss (Dishonest Dealer/Marked Price)', varc: 'Vocabulary & Synonyms/Antonyms', ar: 'Embedded Figures Speed Set', rev: 'Coding Pattern & P&L Tricks', type: 'Study' },
    { date: '2027-02-13', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Statement-Based Reasoning', qa: 'Time and Work & Data Interpretation', varc: 'Reading Comprehension & Cloze Test', ar: 'Mixed AR 20-Question Drill', rev: 'DI Table & Work Efficiency Recap', type: 'Study' },
    { date: '2027-02-14', week: 'Week 2', phase: 'Concept Strengthening & Practice', lr: 'Attempt 2 Mock Test 2 (LR)', qa: 'Attempt 2 Mock Test 2 (QA)', varc: 'Attempt 2 Mock Test 2 (VARC)', ar: 'Attempt 2 Mock Test 2 (AR)', rev: 'Mock Test 2 Analysis & Accuracy Check', type: 'Mock Test' },

    // WEEK 3: Advanced Practice (Feb 15 - Feb 21)
    { date: '2027-02-15', week: 'Week 3', phase: 'Advanced Practice', lr: 'Complex LR Puzzles (4-Set Drill)', qa: 'Advanced Arithmetic (TSD & Boats/Trains)', varc: 'Timed Reading Comprehension (3 Passages)', ar: 'Abstract Reasoning Speed Practice', rev: 'Relative Speed & Puzzle Elimination', type: 'Study' },
    { date: '2027-02-16', week: 'Week 3', phase: 'Advanced Practice', lr: 'Advanced Seating Arrangements (Concentric/Linear)', qa: 'Mixed Data Interpretation (Caselets + Charts)', varc: 'Sentence Correction & Idioms', ar: 'Visual Pattern Speed Drill', rev: 'Caselet Equation Framing', type: 'Study' },
    { date: '2027-02-17', week: 'Week 3', phase: 'Advanced Practice', lr: 'Attempt 2 Mock Test 3 (LR)', qa: 'Attempt 2 Mock Test 3 (QA)', varc: 'Attempt 2 Mock Test 3 (VARC)', ar: 'Attempt 2 Mock Test 3 (AR)', rev: 'Mock Test 3 Time-Per-Question Audit', type: 'Mock Test' },
    { date: '2027-02-18', week: 'Week 3', phase: 'Advanced Practice', lr: 'Complex LR Puzzles & Blood Relation Trees', qa: 'Advanced Arithmetic (PnC & Probability)', varc: 'Timed Reading Comprehension & Inference', ar: 'AR 10-Min High-Speed Drill', rev: 'Mock 3 Weak Area Remediation', type: 'Study' },
    { date: '2027-02-19', week: 'Week 3', phase: 'Advanced Practice', lr: 'Mixed Sectional Test (LR 45 Mins)', qa: 'Mixed Data Interpretation (Radar/Combo)', varc: 'Mixed Sectional Test (VARC 30 Mins)', ar: 'Abstract Reasoning Speed Set', rev: 'Sectional Pacing & Skip Strategy', type: 'Study' },
    { date: '2027-02-20', week: 'Week 3', phase: 'Advanced Practice', lr: 'Advanced Seating & Input-Output', qa: 'Mixed Sectional Test (QA 40 Mins)', varc: 'Para Jumbles & Critical Reasoning', ar: 'Mixed AR Sectional Test', rev: 'Week 3 Formula & Trap Consolidation', type: 'Study' },
    { date: '2027-02-21', week: 'Week 3', phase: 'Advanced Practice', lr: 'Attempt 2 Mock Test 4 (LR)', qa: 'Attempt 2 Mock Test 4 (QA)', varc: 'Attempt 2 Mock Test 4 (VARC)', ar: 'Attempt 2 Mock Test 4 (AR)', rev: 'Mock Test 4 Deep-Dive Analysis', type: 'Mock Test' },

    // WEEK 4: Speed and Accuracy (Feb 22 - Feb 28)
    { date: '2027-02-22', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'LR Puzzle-Solving Speed (3 Puzzles in 18m)', qa: 'Timed QA Practice (25 Qs in 25m)', varc: 'English Accuracy Improvement (Grammar)', ar: 'Abstract Reasoning Timed Sets (25 Qs)', rev: 'Question Selection: 30-Second Skip Rule', type: 'Study' },
    { date: '2027-02-23', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'High-Speed Critical Reasoning & Syllogisms', qa: 'Timed QA Practice (DI + Arithmetic)', varc: 'English Accuracy Improvement (RC)', ar: 'Abstract Reasoning Timed Sets', rev: 'Review Mistakes from Mocks 1–4', type: 'Study' },
    { date: '2027-02-24', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'Attempt 2 Mock Test 5 (LR)', qa: 'Attempt 2 Mock Test 5 (QA)', varc: 'Attempt 2 Mock Test 5 (VARC)', ar: 'Attempt 2 Mock Test 5 (AR)', rev: 'Mock Test 5 Analysis & Speed Metrics', type: 'Mock Test' },
    { date: '2027-02-25', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'LR Puzzle-Solving Speed (Seating Focus)', qa: 'Timed QA Practice (Geometry & Mensuration)', varc: 'English Accuracy (FIB + Sentence Improvement)', ar: 'Abstract Reasoning Timed Sets', rev: 'Silly Mistake Reduction Checklist', type: 'Study' },
    { date: '2027-02-26', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'Question Selection & Time Management Drill', qa: 'Timed QA Speed Booster (Option Elimination)', varc: 'Timed VARC Accuracy Set', ar: 'AR 8-Minute Blitz (15 Qs)', rev: 'Review Mistakes from Previous Mocks', type: 'Study' },
    { date: '2027-02-27', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'Mixed LR Speed Set', qa: 'Arithmetic & DI Rapid Fire', varc: 'RC + Vocab Accuracy Check', ar: 'Visual Pattern Speed Drill', rev: 'Pre-Mock Strategy Calibration', type: 'Study' },
    { date: '2027-02-28', week: 'Week 4', phase: 'Speed & Accuracy', lr: 'Attempt 2 Mock Test 6 (LR)', qa: 'Attempt 2 Mock Test 6 (QA)', varc: 'Attempt 2 Mock Test 6 (VARC)', ar: 'Attempt 2 Mock Test 6 (AR)', rev: 'Mock Test 6 Analysis & February Review', type: 'Mock Test' },

    // WEEK 5: Mock Test Intensive (Mar 1 - Mar 7)
    { date: '2027-03-01', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Attempt 2 Mock Test 7 (LR)', qa: 'Attempt 2 Mock Test 7 (QA)', varc: 'Attempt 2 Mock Test 7 (VARC)', ar: 'Attempt 2 Mock Test 7 (AR)', rev: 'Detailed Mock 7 Analysis', type: 'Mock Test' },
    { date: '2027-03-02', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Weak-Topic Revision (LR Puzzles)', qa: 'Formula and Shortcut Revision (Arithmetic)', varc: 'Accuracy Improvement (RC & Para Jumbles)', ar: 'AR Error-Log Practice', rev: 'Mock 7 Unattempted Question Review', type: 'Study' },
    { date: '2027-03-03', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Attempt 2 Mock Test 8 (LR)', qa: 'Attempt 2 Mock Test 8 (QA)', varc: 'Attempt 2 Mock Test 8 (VARC)', ar: 'Attempt 2 Mock Test 8 (AR)', rev: 'Detailed Mock 8 Analysis', type: 'Mock Test' },
    { date: '2027-03-04', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Weak-Topic Revision (Verbal LR & DS)', qa: 'Weak-Topic Revision (DI & Modern Math)', varc: 'Grammar & Vocabulary Accuracy Drill', ar: 'AR Speed & Accuracy Set', rev: 'Formula and Shortcut Revision', type: 'Study' },
    { date: '2027-03-05', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Sectional Speed Practice (LR)', qa: 'Formula and Shortcut Revision (Geometry/Algebra)', varc: 'Timed RC Practice', ar: 'AR 10-Min Drill', rev: 'Accuracy Improvement Audit', type: 'Study' },
    { date: '2027-03-06', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Attempt 2 Mock Test 9 (LR)', qa: 'Attempt 2 Mock Test 9 (QA)', varc: 'Attempt 2 Mock Test 9 (VARC)', ar: 'Attempt 2 Mock Test 9 (AR)', rev: 'Detailed Mock 9 Analysis', type: 'Mock Test' },
    { date: '2027-03-07', week: 'Week 5', phase: 'Mock Test Intensive', lr: 'Weekly Error Log Re-test (LR)', qa: 'Weekly Error Log Re-test (QA)', varc: 'Weekly Error Log Re-test (VARC)', ar: 'Weekly Error Log Re-test (AR)', rev: 'Identify Top 2 Weakest Sections for Week 6', type: 'Revision & Test' },

    // WEEK 6: Performance Improvement (Mar 8 - Mar 14)
    { date: '2027-03-08', week: 'Week 6', phase: 'Performance Improvement', lr: 'Attempt 2 Mock Test 10 (LR)', qa: 'Attempt 2 Mock Test 10 (QA)', varc: 'Attempt 2 Mock Test 10 (VARC)', ar: 'Attempt 2 Mock Test 10 (AR)', rev: 'Mock 10 Question Selection Analysis', type: 'Mock Test' },
    { date: '2027-03-09', week: 'Week 6', phase: 'Performance Improvement', lr: 'Strengthen Weakest Section Drill A', qa: 'Section-Wise Timed Practice (QA)', varc: 'Revise Frequently Incorrect VARC Qs', ar: 'AR Speed Drill', rev: 'Improve Question Selection Matrix', type: 'Study' },
    { date: '2027-03-10', week: 'Week 6', phase: 'Performance Improvement', lr: 'Attempt 2 Mock Test 11 (LR)', qa: 'Attempt 2 Mock Test 11 (QA)', varc: 'Attempt 2 Mock Test 11 (VARC)', ar: 'Attempt 2 Mock Test 11 (AR)', rev: 'Mock 11 Analysis & Pacing Adjustment', type: 'Mock Test' },
    { date: '2027-03-11', week: 'Week 6', phase: 'Performance Improvement', lr: 'Section-Wise Timed Practice (LR)', qa: 'Strengthen Weakest Section Drill B', varc: 'Timed VARC Accuracy Practice', ar: 'AR Pattern Revision', rev: 'Revise Frequently Incorrect Questions', type: 'Study' },
    { date: '2027-03-12', week: 'Week 6', phase: 'Performance Improvement', lr: 'Puzzle & Seating Selection Drill', qa: 'Arithmetic & DI High-Yield Set', varc: 'RC & Grammar Rapid Drill', ar: 'AR Timed Set', rev: 'Weakest Two Sections Deep Practice', type: 'Study' },
    { date: '2027-03-13', week: 'Week 6', phase: 'Performance Improvement', lr: 'Attempt 2 Mock Test 12 (LR)', qa: 'Attempt 2 Mock Test 12 (QA)', varc: 'Attempt 2 Mock Test 12 (VARC)', ar: 'Attempt 2 Mock Test 12 (AR)', rev: 'Mock 12 Analysis (Target: 115+)', type: 'Mock Test' },
    { date: '2027-03-14', week: 'Week 6', phase: 'Performance Improvement', lr: 'Frequently Incorrect LR Review', qa: 'Frequently Incorrect QA Review', varc: 'Frequently Incorrect VARC Review', ar: 'Frequently Incorrect AR Review', rev: 'Week 6 Score Trajectory Audit', type: 'Revision & Test' },

    // WEEK 7: Final Practice and Correction (Mar 15 - Mar 21)
    { date: '2027-03-15', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'Attempt 2 Mock Test 13 (LR)', qa: 'Attempt 2 Mock Test 13 (QA)', varc: 'Attempt 2 Mock Test 13 (VARC)', ar: 'Attempt 2 Mock Test 13 (AR)', rev: 'Mock 13 Speed & Accuracy Breakdown', type: 'Mock Test' },
    { date: '2027-03-16', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'Logical Reasoning Revision (Puzzles/Seating)', qa: 'Quantitative Aptitude Revision (Arithmetic)', varc: 'English & AR Revision Set', ar: 'AR Visual Traps Review', rev: 'Revise Error-Log Questions (Batch 1)', type: 'Study' },
    { date: '2027-03-17', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'Attempt 2 Mock Test 14 (LR)', qa: 'Attempt 2 Mock Test 14 (QA)', varc: 'Attempt 2 Mock Test 14 (VARC)', ar: 'Attempt 2 Mock Test 14 (AR)', rev: 'Mock 14 Speed & Accuracy Breakdown', type: 'Mock Test' },
    { date: '2027-03-18', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'Logical Reasoning Revision (Verbal/DS/IO)', qa: 'Quantitative Aptitude Revision (DI/Geometry)', varc: 'English Revision (RC & Grammar)', ar: 'Abstract Reasoning Revision', rev: 'Revise Error-Log Questions (Batch 2)', type: 'Study' },
    { date: '2027-03-19', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'High-Accuracy LR Set', qa: 'High-Accuracy QA Set', varc: 'High-Accuracy VARC Set', ar: 'High-Accuracy AR Set', rev: 'Analyse Speed vs Accuracy Sweet Spot', type: 'Study' },
    { date: '2027-03-20', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'Attempt 2 Mock Test 15 (LR)', qa: 'Attempt 2 Mock Test 15 (QA)', varc: 'Attempt 2 Mock Test 15 (VARC)', ar: 'Attempt 2 Mock Test 15 (AR)', rev: 'Mock 15 Complete Analysis', type: 'Mock Test' },
    { date: '2027-03-21', week: 'Week 7', phase: 'Final Practice & Correction', lr: 'All LR Error-Log Questions', qa: 'All QA Error-Log Questions', varc: 'All VARC Error-Log Questions', ar: 'All AR Error-Log Questions', rev: 'Complete Error-Log Closure', type: 'Revision & Test' },

    // WEEK 8: 10-Day Final Revision (Mar 22 - Mar 31)
    { date: '2027-03-22', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: '15-Min LR Warmup', qa: 'Quantitative Aptitude Formulas (Complete Sweep)', varc: '1 RC Passage', ar: '10 AR Questions', rev: 'QA Formula Book & Shortcut Sheet', type: 'Revision & Test' },
    { date: '2027-03-23', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Logical Reasoning Revision (All 13 Topics)', qa: '15-Min Arithmetic Warmup', varc: '15 Grammar Questions', ar: '10 AR Questions', rev: 'Puzzle & Syllogism Decision Rules', type: 'Revision & Test' },
    { date: '2027-03-24', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: '15-Min LR Warmup', qa: '15-Min DI Warmup', varc: 'English and RC Revision (All 13 Topics)', ar: '10 AR Questions', rev: 'High-Frequency Vocab & Grammar Rules', type: 'Revision & Test' },
    { date: '2027-03-25', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: '15-Min LR Warmup', qa: '15-Min QA Warmup', varc: '1 RC Passage', ar: 'Abstract Reasoning Revision (All 9 Visual Types)', rev: 'Visual Pattern & Rotation Checklist', type: 'Revision & Test' },
    { date: '2027-03-26', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Full Mock Test 16 (LR)', qa: 'Full Mock Test 16 (QA)', varc: 'Full Mock Test 16 (VARC)', ar: 'Full Mock Test 16 (AR)', rev: 'Full Mock Test 16 & Analysis', type: 'Mock Test' },
    { date: '2027-03-27', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Weak-Topic Correction (LR)', qa: 'Weak-Topic Correction (QA)', varc: 'Weak-Topic Correction (VARC)', ar: 'Weak-Topic Correction (AR)', rev: 'Fix Last Remaining Mock 16 Gaps', type: 'Study' },
    { date: '2027-03-28', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Full Mock Test 17 (LR)', qa: 'Full Mock Test 17 (QA)', varc: 'Full Mock Test 17 (VARC)', ar: 'Full Mock Test 17 (AR)', rev: 'Final Full Mock Test 17 & Analysis', type: 'Mock Test' },
    { date: '2027-03-29', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Quick LR Rules Recap', qa: 'Formula Revision (Squares, Cubes, Ratios, Geometry)', varc: 'Vocabulary Revision (Root Words, Idioms)', ar: 'Quick AR Recap', rev: 'Formula & Vocabulary Memory Check', type: 'Revision & Test' },
    { date: '2027-03-30', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: 'Light Mixed Practice (15 Qs)', qa: 'Light Mixed Practice (15 Qs)', varc: 'Light Mixed Practice (10 Qs)', ar: 'Light Mixed Practice (10 Qs)', rev: 'Finalize 120-Minute Exam Pacing Strategy', type: 'Revision & Test' },
    { date: '2027-03-31', week: 'Week 8', phase: 'Final Revision (10-Day Sprint)', lr: '5 Light Warmup Qs', qa: '5 Light Formula Checks', varc: '1 Light Passage', ar: '5 Visual Warmup Qs', rev: 'Light Revision, Document Check & Peak Readiness', type: 'Revision & Test' },
  ];

  return rawPlan.map((item, idx) => ({
    id: `att2-${idx + 1}`,
    attempt_number: 2,
    scheduled_date: item.date,
    original_date: item.date,
    week_label: item.week,
    phase_label: item.phase,
    lr_topic: item.lr,
    qa_topic: item.qa,
    varc_topic: item.varc,
    ar_topic: item.ar,
    revision_focus: item.rev,
    activity_type: item.type,
    expected_minutes: 180,
    status: 'Scheduled',
    rescheduled_count: 0,
    notes: ''
  }));
}

// ============================================================================
// 3. MINIMAL SUPABASE REST + AUTH CLIENT (ZERO EXTERNAL SDK DEPENDENCY ERRORS)
// ============================================================================
class LightweightSupabaseClient {
  constructor(url, anonKey) {
    this.url = url ? url.replace(/\/$/, '') : '';
    this.anonKey = anonKey || '';
    this.session = null;
  }

  isConfigured() {
    return Boolean(this.url && this.anonKey && this.url.startsWith('http'));
  }

  headers(extra = {}) {
    const h = {
      apikey: this.anonKey,
      'Content-Type': 'application/json',
      ...extra
    };
    if (this.session?.access_token) {
      h.Authorization = `Bearer ${this.session.access_token}`;
    } else {
      h.Authorization = `Bearer ${this.anonKey}`;
    }
    return h;
  }

  async signUp(email, password) {
    const res = await fetch(`${this.url}/auth/v1/signup`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'Signup failed');
    if (data.access_token) this.session = data;
    return data;
  }

  async signIn(email, password) {
    const res = await fetch(`${this.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'Login failed');
    this.session = data;
    return data;
  }

  async signOut() {
    if (this.session?.access_token) {
      await fetch(`${this.url}/auth/v1/logout`, {
        method: 'POST',
        headers: this.headers()
      }).catch(() => {});
    }
    this.session = null;
  }

  async upsert(table, payload, onConflict = '') {
    if (!this.isConfigured() || !this.session?.user?.id) {
      throw new Error('Not signed in with active Supabase session');
    }
    const query = onConflict ? `?on_conflict=${onConflict}` : '';
    const res = await fetch(`${this.url}/rest/v1/${table}${query}`, {
      method: 'POST',
      headers: this.headers({ Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || errBody.hint || `Supabase sync error (${res.status}) on ${table}`);
    }
    return res.json();
  }

  async select(table, userId) {
    if (!this.isConfigured() || !this.session?.user?.id) return null;
    const col = table === 'profiles' ? 'id' : 'user_id';
    const res = await fetch(`${this.url}/rest/v1/${table}?${col}=eq.${userId}`, {
      headers: this.headers()
    });
    if (!res.ok) throw new Error(`Supabase fetch error on ${table}`);
    return res.json();
  }
}

// ============================================================================
// 4. HELPER UTILITIES
// ============================================================================
const STORAGE_KEY = 'mbacet2027_study_planner_v1';

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function getSmartDefaultDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultAppState() {
  const syllabus = INITIAL_SYLLABUS.map((item) => ({
    ...item,
    status: 'Not Started',
    date_started: '',
    date_completed: '',
    confidence: 2,
    questions_practised: 0,
    accuracy_pct: 0,
    notes: ''
  }));

  return {
    settings: {
      studentName: 'MBA CET 2027 Aspirant',
      prepLevel: 'Beginner',
      mathLevel: 'Average',
      englishLevel: 'Average',
      workStart: '09:00',
      workEnd: '19:00',
      studyStartTime: '20:15',
      dailyStudyMinutes: 180,
      studyStartDate: '2026-12-17',
      attempt1WindowStart: '2027-01-28',
      attempt1WindowEnd: '2027-01-30',
      attempt1ConfirmedDate: '',
      attempt2WindowStart: '2027-04-01',
      attempt2WindowEnd: '2027-04-03',
      attempt2ConfirmedDate: '',
      examPattern: {
        LR: 60,
        AR: 10,
        QA: 40,
        VARC: 40,
        total: 150,
        duration: 120,
        marksPerQuestion: 1,
        negativeMarking: false,
        mode: 'Online (CBT)',
        medium: 'English'
      },
      revisionIntervals: [1, 3, 7, 14],
      performanceTargets: [
        { id: 't1', stage: 'Baseline Diagnostic', min: 0, max: 0, note: 'Record actual baseline score' },
        { id: 't2', stage: 'End of Week 2', min: 70, max: 85, note: 'Core topics foundation check' },
        { id: 't3', stage: 'End of Week 4', min: 90, max: 105, note: 'First syllabus pass complete' },
        { id: 't4', stage: 'Week 5', min: 105, max: 115, note: 'Mock momentum & weak-topic fixes' },
        { id: 't5', stage: 'Final Preparation', min: 115, max: 125, note: 'Peak accuracy & time management' }
      ],
      timetableBlocks: DEFAULT_TIMETABLE_BLOCKS,
      supabaseUrl: '',
      supabaseAnonKey: ''
    },
    activeAttempt: 1,
    selectedDate: getSmartDefaultDate(),
    schedule: [...generateAttempt1Schedule(), ...generateAttempt2Schedule()],
    sessionsByDate: {},
    syllabus,
    practiceRecords: [
      {
        id: 'pr-sample-1',
        practice_date: '2026-12-17',
        subject: 'Logical Reasoning',
        topic: 'Series and Patterns',
        attempted: 25,
        correct: 20,
        incorrect: 5,
        unanswered: 0,
        time_taken_minutes: 28,
        accuracy_pct: 80.0
      },
      {
        id: 'pr-sample-2',
        practice_date: '2026-12-17',
        subject: 'Quantitative Aptitude',
        topic: 'Number System',
        attempted: 20,
        correct: 15,
        incorrect: 5,
        unanswered: 0,
        time_taken_minutes: 32,
        accuracy_pct: 75.0
      }
    ],
    mockTests: [
      {
        id: 'mock-sample-1',
        attempt_number: 1,
        mock_name: 'Baseline Diagnostic Mock 0',
        test_date: '2026-12-17',
        time_taken_minutes: 120,
        lr_score: 32,
        ar_score: 6,
        qa_score: 16,
        varc_score: 18,
        total_score: 72,
        attempted: 115,
        correct: 72,
        incorrect: 43,
        unanswered: 35,
        strongest_topics: 'Blood Relations, Figure Series, Simplification',
        weakest_topics: 'Floor Puzzles, Permutation & Combination, Para Jumbles',
        mistakes_made: 'Spent 14 minutes stuck on one floor puzzle; rushed last 15 QA questions.',
        topics_to_revise: 'Linear & Circular Seating, Percentages, RC Inference',
        action_plan: 'Follow strict 3-minute cutoff per puzzle and build fraction-to-percentage speed.'
      }
    ],
    revisions: [
      {
        id: 'rev-sample-1',
        section: 'Logical Reasoning',
        topic_name: 'Series and Patterns',
        revision_round: 1,
        interval_days: 1,
        due_date: '2026-12-18',
        status: 'Pending',
        completed_date: ''
      }
    ]
  };
}

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [appState, setAppState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const def = getDefaultAppState();
        return {
          ...def,
          ...parsed,
          settings: { ...def.settings, ...(parsed.settings || {}) }
        };
      }
    } catch (e) {
      console.error('Failed to load saved state:', e);
    }
    return getDefaultAppState();
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Active study session timer state
  const [runningBlockId, setRunningBlockId] = useState(null);
  const [timerMode, setTimerMode] = useState('countdown');

  // Supabase Auth & Sync state
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [syncStatus, setSyncStatus] = useState('Local Ready');

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (e) {
      console.error('Failed to persist state:', e);
    }
  }, [appState]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3500);
  };

  // Supabase client instance (preserve session across state updates)
  const sbSessionRef = useRef(null);
  const sbClient = useMemo(() => {
    const client = new LightweightSupabaseClient(
      appState.settings.supabaseUrl,
      appState.settings.supabaseAnonKey
    );
    client.session = sbSessionRef.current;
    return client;
  }, [appState.settings.supabaseUrl, appState.settings.supabaseAnonKey]);

  // Active timer ticker
  useEffect(() => {
    if (!runningBlockId) return;
    const interval = setInterval(() => {
      setAppState((prev) => {
        const dateKey = prev.selectedDate;
        const daySessions = prev.sessionsByDate[dateKey] || {};
        const current = daySessions[runningBlockId] || {
          status: 'In Progress',
          actualSeconds: 0,
          notes: ''
        };
        return {
          ...prev,
          sessionsByDate: {
            ...prev.sessionsByDate,
            [dateKey]: {
              ...daySessions,
              [runningBlockId]: {
                ...current,
                status: 'In Progress',
                actualSeconds: (current.actualSeconds || 0) + 1
              }
            }
          }
        };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [runningBlockId]);

  const selectedDate = appState.selectedDate;
  const activeAttempt = appState.activeAttempt;

  const currentScheduleItem = useMemo(() => {
    return (
      appState.schedule.find(
        (s) => s.scheduled_date === selectedDate && s.attempt_number === activeAttempt
      ) ||
      appState.schedule.find((s) => s.scheduled_date === selectedDate) ||
      null
    );
  }, [appState.schedule, selectedDate, activeAttempt]);

  const nextScheduleItem = useMemo(() => {
    const sorted = appState.schedule
      .filter((s) => s.attempt_number === activeAttempt && s.scheduled_date > selectedDate && s.status !== 'Completed')
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
    return sorted[0] || null;
  }, [appState.schedule, activeAttempt, selectedDate]);

  const pendingScheduleItems = useMemo(() => {
    return appState.schedule
      .filter(
        (s) =>
          s.attempt_number === activeAttempt &&
          (s.status === 'Pending' || (s.scheduled_date < selectedDate && s.status !== 'Completed'))
      )
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  }, [appState.schedule, activeAttempt, selectedDate]);

  const dueRevisionsToday = useMemo(() => {
    return appState.revisions.filter(
      (r) => r.status === 'Pending' && r.due_date <= selectedDate
    );
  }, [appState.revisions, selectedDate]);

  const todayBlocks = useMemo(() => {
    const daySessions = appState.sessionsByDate[selectedDate] || {};
    return appState.settings.timetableBlocks.map((blk) => {
      let topicForBlock = 'Break & Mental Reset';
      if (!blk.isBreak) {
        if (currentScheduleItem) {
          if (blk.subject === 'Logical Reasoning') topicForBlock = currentScheduleItem.lr_topic;
          else if (blk.subject === 'Quantitative Aptitude') topicForBlock = currentScheduleItem.qa_topic;
          else if (blk.subject === 'Verbal Ability & RC') topicForBlock = currentScheduleItem.varc_topic;
          else if (blk.subject === 'Abstract Reasoning') topicForBlock = currentScheduleItem.ar_topic;
          else topicForBlock = currentScheduleItem.revision_focus;
        } else {
          topicForBlock =
            blk.subject === 'Revision & Error Analysis'
              ? 'Spaced Repetition & Error Log Review'
              : `Self-Paced ${blk.subject} Practice`;
        }
      }
      const savedSession = daySessions[blk.id] || {};
      return {
        ...blk,
        topic: topicForBlock,
        status: savedSession.status || 'Scheduled',
        actualSeconds: savedSession.actualSeconds || 0,
        notes: savedSession.notes || '',
        plannedQuestions: savedSession.plannedQuestions ?? blk.plannedQuestions
      };
    });
  }, [appState.settings.timetableBlocks, appState.sessionsByDate, selectedDate, currentScheduleItem]);

  const metrics = useMemo(() => {
    const totalTopics = appState.syllabus.length;
    const completedTopics = appState.syllabus.filter((t) => t.status === 'Completed').length;
    const syllabusPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const studyBlocks = todayBlocks.filter((b) => !b.isBreak);
    const completedBlocks = studyBlocks.filter((b) => b.status === 'Completed').length;
    const todayPct = studyBlocks.length > 0 ? Math.round((completedBlocks / studyBlocks.length) * 100) : 0;

    const plannedTodaySecs = studyBlocks.reduce((acc, b) => acc + b.duration * 60, 0);
    const actualTodaySecs = studyBlocks.reduce((acc, b) => acc + (b.actualSeconds || 0), 0);
    const remainingTodayMins = Math.max(0, Math.round((plannedTodaySecs - actualTodaySecs) / 60));

    let totalSecondsAll = 0;
    const activeDates = new Set();
    Object.entries(appState.sessionsByDate).forEach(([dt, blks]) => {
      let daySecs = 0;
      Object.values(blks).forEach((s) => {
        daySecs += s.actualSeconds || 0;
        if (s.status === 'Completed') activeDates.add(dt);
      });
      totalSecondsAll += daySecs;
    });
    const totalStudyHours = (totalSecondsAll / 3600).toFixed(1);

    let streak = 0;
    let checkDate = selectedDate;
    for (let i = 0; i < 120; i++) {
      const dayHasCompleted =
        activeDates.has(checkDate) ||
        appState.schedule.some((s) => s.scheduled_date === checkDate && s.status === 'Completed');
      if (dayHasCompleted) {
        streak++;
        checkDate = addDaysStr(checkDate, -1);
      } else if (i === 0) {
        checkDate = addDaysStr(checkDate, -1);
      } else {
        break;
      }
    }

    const targetExamDate =
      activeAttempt === 1
        ? appState.settings.attempt1ConfirmedDate || appState.settings.attempt1WindowStart
        : appState.settings.attempt2ConfirmedDate || appState.settings.attempt2WindowStart;

    const [ty, tm, td] = targetExamDate.split('-').map(Number);
    const [sy, sm, sd] = selectedDate.split('-').map(Number);
    const diffDays = Math.round(
      (Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / (1000 * 60 * 60 * 24)
    );

    const upcomingMock = appState.schedule
      .filter(
        (s) =>
          s.attempt_number === activeAttempt &&
          s.activity_type === 'Mock Test' &&
          s.scheduled_date >= selectedDate &&
          s.status !== 'Completed'
      )
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];

    return {
      totalTopics,
      completedTopics,
      syllabusPct,
      completedBlocks,
      totalStudyBlocks: studyBlocks.length,
      todayPct,
      remainingTodayMins,
      actualTodayMins: Math.round(actualTodaySecs / 60),
      totalStudyHours,
      streak,
      diffDays,
      targetExamDate,
      upcomingMock
    };
  }, [appState, todayBlocks, selectedDate, activeAttempt]);

  // ==========================================================================
  // SESSION & SMART RESCHEDULING ACTIONS
  // ==========================================================================
  const handleStartSession = (blockId) => {
    setRunningBlockId(blockId);
    setAppState((prev) => {
      const daySessions = prev.sessionsByDate[selectedDate] || {};
      const existing = daySessions[blockId] || { actualSeconds: 0, notes: '' };
      return {
        ...prev,
        sessionsByDate: {
          ...prev.sessionsByDate,
          [selectedDate]: {
            ...daySessions,
            [blockId]: { ...existing, status: 'In Progress' }
          }
        }
      };
    });
    showToast('Study timer started. Focus mode active!', 'info');
  };

  const handlePauseSession = () => {
    setRunningBlockId(null);
    showToast('Timer paused.', 'info');
  };

  const handleCompleteSession = (block) => {
    if (runningBlockId === block.id) setRunningBlockId(null);
    setAppState((prev) => {
      const daySessions = prev.sessionsByDate[selectedDate] || {};
      const existing = daySessions[block.id] || { actualSeconds: 0, notes: '' };
      const finalSecs = existing.actualSeconds > 0 ? existing.actualSeconds : block.duration * 60;

      const updatedDaySessions = {
        ...daySessions,
        [block.id]: {
          ...existing,
          status: 'Completed',
          actualSeconds: finalSecs
        }
      };

      const studyBlocks = prev.settings.timetableBlocks.filter((b) => !b.isBreak);
      const allDone = studyBlocks.every((b) => updatedDaySessions[b.id]?.status === 'Completed');

      const updatedSchedule = prev.schedule.map((item) => {
        if (item.scheduled_date === selectedDate && item.attempt_number === prev.activeAttempt) {
          return {
            ...item,
            status: allDone ? 'Completed' : 'In Progress'
          };
        }
        return item;
      });

      return {
        ...prev,
        sessionsByDate: {
          ...prev.sessionsByDate,
          [selectedDate]: updatedDaySessions
        },
        schedule: updatedSchedule
      };
    });
    showToast(`Completed: ${block.subject}!`);
  };

  const handleMarkSessionPending = (block) => {
    if (runningBlockId === block.id) setRunningBlockId(null);
    setAppState((prev) => {
      const daySessions = prev.sessionsByDate[selectedDate] || {};
      const existing = daySessions[block.id] || { actualSeconds: 0, notes: '' };
      const updatedSchedule = prev.schedule.map((item) => {
        if (item.scheduled_date === selectedDate && item.attempt_number === prev.activeAttempt) {
          return { ...item, status: 'Pending' };
        }
        return item;
      });
      return {
        ...prev,
        sessionsByDate: {
          ...prev.sessionsByDate,
          [selectedDate]: {
            ...daySessions,
            [block.id]: { ...existing, status: 'Pending' }
          }
        },
        schedule: updatedSchedule
      };
    });
    showToast(`${block.subject} marked as Pending & added to queue.`, 'warning');
  };

  const handleUpdateSessionNotes = (blockId, notes) => {
    setAppState((prev) => {
      const daySessions = prev.sessionsByDate[selectedDate] || {};
      const existing = daySessions[blockId] || { status: 'Scheduled', actualSeconds: 0 };
      return {
        ...prev,
        sessionsByDate: {
          ...prev.sessionsByDate,
          [selectedDate]: {
            ...daySessions,
            [blockId]: { ...existing, notes }
          }
        }
      };
    });
  };

  const handleSmartReschedule = (scheduleItemId, targetDateOverride = null) => {
    setAppState((prev) => {
      const targetItem = prev.schedule.find((s) => s.id === scheduleItemId);
      if (!targetItem) return prev;

      let chosenDate = targetDateOverride;
      if (!chosenDate) {
        for (let offset = 2; offset <= 21; offset++) {
          const candidate = addDaysStr(prev.selectedDate, offset);
          const existingOnDay = prev.schedule.filter(
            (s) => s.attempt_number === targetItem.attempt_number && s.scheduled_date === candidate
          );
          if (
            existingOnDay.length === 0 ||
            (existingOnDay.length === 1 && existingOnDay[0].activity_type === 'Revision & Test')
          ) {
            chosenDate = candidate;
            break;
          }
        }
        if (!chosenDate) chosenDate = addDaysStr(prev.selectedDate, 2);
      }

      const updatedSchedule = prev.schedule.map((s) => {
        if (s.id === scheduleItemId) {
          return {
            ...s,
            scheduled_date: chosenDate,
            status: 'Scheduled',
            rescheduled_count: (s.rescheduled_count || 0) + 1
          };
        }
        return s;
      });

      showToast(`Rescheduled "${targetItem.lr_topic} / ${targetItem.qa_topic}" to ${formatDisplayDate(chosenDate)} (Original date ${targetItem.original_date} preserved).`);
      return { ...prev, schedule: updatedSchedule };
    });
  };

  const handleCompleteScheduleDay = (scheduleItemId) => {
    setAppState((prev) => ({
      ...prev,
      schedule: prev.schedule.map((s) =>
        s.id === scheduleItemId ? { ...s, status: 'Completed' } : s
      )
    }));
    showToast('Study day marked as Completed!');
  };

  // ==========================================================================
  // SYLLABUS & SPACED REPETITION ENGINE
  // ==========================================================================
  const handleUpdateTopic = (code, updates) => {
    setAppState((prev) => {
      let newRevisions = [...prev.revisions];
      const updatedSyllabus = prev.syllabus.map((topic) => {
        if (topic.code !== code) return topic;
        const merged = { ...topic, ...updates };
        if (updates.status === 'In Progress' && !merged.date_started) {
          merged.date_started = prev.selectedDate;
        }
        if (updates.status === 'Completed' && topic.status !== 'Completed') {
          merged.date_completed = prev.selectedDate;
          if (!merged.date_started) merged.date_started = prev.selectedDate;
          const intervals = prev.settings.revisionIntervals || [1, 3, 7, 14];
          intervals.forEach((days, idx) => {
            newRevisions.push({
              id: `rev-${code}-r${idx + 1}-${Date.now()}-${idx}`,
              section: topic.section,
              topic_name: topic.name,
              revision_round: idx + 1,
              interval_days: days,
              due_date: addDaysStr(prev.selectedDate, days),
              status: 'Pending',
              completed_date: ''
            });
          });
          showToast(`Topic completed! Scheduled ${intervals.length} spaced-repetition revisions.`);
        }
        return merged;
      });
      return { ...prev, syllabus: updatedSyllabus, revisions: newRevisions };
    });
  };

  const handleCompleteRevision = (revId) => {
    setAppState((prev) => ({
      ...prev,
      revisions: prev.revisions.map((r) =>
        r.id === revId ? { ...r, status: 'Completed', completed_date: prev.selectedDate } : r
      )
    }));
    showToast('Revision session completed!');
  };

  // ==========================================================================
  // CLOUD SYNC & AUTH HANDLERS
  // ==========================================================================
  const handleSupabaseAuth = async (e) => {
    e.preventDefault();
    if (!sbClient.isConfigured()) {
      showToast('Enter your Supabase URL & Anon Key in Settings first.', 'error');
      return;
    }
    try {
      setSyncStatus('Authenticating...');
      const res =
        authMode === 'login'
          ? await sbClient.signIn(authEmail, authPassword)
          : await sbClient.signUp(authEmail, authPassword);
      sbSessionRef.current = sbClient.session;
      const loggedUser = res.user || sbClient.session?.user || { email: authEmail };
      setSupabaseUser(loggedUser);
      setAuthModalOpen(false);
      if (!sbClient.session?.access_token) {
        setSyncStatus('Confirm Email');
        showToast('Account created! Turn OFF "Confirm email" in Supabase Auth, then Sign In.', 'warning');
        return;
      }
      setSyncStatus('Connected');
      const rows = await sbClient.select('user_settings', loggedUser.id).catch(() => null);
      if (rows && rows[0]?.app_state_snapshot) {
        setAppState((prev) => ({
          ...prev,
          ...rows[0].app_state_snapshot,
          settings: {
            ...prev.settings,
            ...(rows[0].app_state_snapshot.settings || {}),
            supabaseUrl: prev.settings.supabaseUrl,
            supabaseAnonKey: prev.settings.supabaseAnonKey
          }
        }));
        setSyncStatus('Synced');
        showToast(`Signed in & restored cloud data for ${authEmail}!`);
      } else {
        showToast(`Signed in as ${authEmail}. Click "Sync Now" to push data.`);
      }
    } catch (err) {
      setSyncStatus('Auth Error');
      showToast(err.message, 'error');
    }
  };

  const handleManualCloudPush = async () => {
    if (!sbClient.isConfigured() || !supabaseUser?.id) {
      showToast('Sign in with configured Supabase credentials to sync to cloud.', 'warning');
      return;
    }
    try {
      setSyncStatus('Syncing...');
      const { supabaseAnonKey, ...safeSettings } = appState.settings;
      await sbClient.upsert('user_settings', {
        user_id: supabaseUser.id,
        work_start: appState.settings.workStart,
        work_end: appState.settings.workEnd,
        study_start_time: appState.settings.studyStartTime,
        daily_study_minutes: appState.settings.dailyStudyMinutes,
        attempt1_window_start: appState.settings.attempt1WindowStart,
        attempt1_window_end: appState.settings.attempt1WindowEnd,
        attempt2_window_start: appState.settings.attempt2WindowStart,
        attempt2_window_end: appState.settings.attempt2WindowEnd,
        exam_pattern: appState.settings.examPattern,
        revision_intervals: appState.settings.revisionIntervals,
        performance_targets: appState.settings.performanceTargets,
        timetable_blocks: appState.settings.timetableBlocks,
        app_state_snapshot: { ...appState, settings: safeSettings },
        updated_at: new Date().toISOString()
      }, 'user_id');
      setSyncStatus('Synced');
      showToast('All study progress synced to Supabase!');
    } catch (err) {
      setSyncStatus('Sync Failed');
      showToast(err.message, 'error');
    }
  };

  // ==========================================================================
  // NAVIGATION ITEMS
  // ==========================================================================
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'timetable', label: 'Daily Timetable', icon: Clock },
    { id: 'calendar', label: 'Study Calendar', icon: CalendarIcon },
    { id: 'attempt1', label: 'Attempt 1 – January', icon: Target },
    { id: 'attempt2', label: 'Attempt 2 – April', icon: Compass },
    { id: 'syllabus', label: 'Syllabus Tracker', icon: BookOpen },
    { id: 'practice', label: 'Practice Tracker', icon: CheckSquare },
    { id: 'mocks', label: 'Mock Tests', icon: FileSpreadsheet },
    { id: 'revisions', label: 'Revision Planner', icon: RotateCcw },
    { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings & Setup', icon: SettingsIcon },
  ];

  const themeRoot = darkMode
    ? 'dark bg-slate-950 text-slate-100'
    : 'bg-slate-50 text-slate-900';

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900';

  const subTextClass = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className={`min-h-screen flex flex-col lg:flex-row transition-colors duration-200 ${themeRoot}`}>
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : toast.type === 'warning'
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Mobile Top Header */}
      <header
        className={`lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b ${
          darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'
        } backdrop-blur`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">MBA CET 2027</h1>
            <p className={`text-[11px] ${subTextClass}`}>Study Planner</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-lg border ${
              darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
            }`}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className={`p-2 rounded-lg border ${
              darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
            }`}
            aria-label="Open menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 flex flex-col border-r ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <div className="p-5 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight">MBA CET 2027</div>
              <div className={`text-xs ${subTextClass}`}>Smart Study Planner</div>
            </div>
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`hidden lg:flex p-2 rounded-lg border transition-colors ${
              darkMode
                ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
            title="Toggle Light/Dark Theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>

        {/* Attempt Switcher Pill in Sidebar */}
        <div className="px-4 pt-4">
          <div className={`p-1 rounded-xl grid grid-cols-2 gap-1 text-xs font-semibold ${darkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
            <button
              onClick={() => setAppState((p) => ({ ...p, activeAttempt: 1 }))}
              className={`py-2 px-2 rounded-lg transition-all ${
                activeAttempt === 1
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : `${subTextClass} hover:text-indigo-500`
              }`}
            >
              Attempt 1 (Jan)
            </button>
            <button
              onClick={() => setAppState((p) => ({ ...p, activeAttempt: 2 }))}
              className={`py-2 px-2 rounded-lg transition-all ${
                activeAttempt === 2
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : `${subTextClass} hover:text-indigo-500`
              }`}
            >
              Attempt 2 (Apr)
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : darkMode
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'revisions' && dueRevisionsToday.length > 0 && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {dueRevisionsToday.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Cloud / Persistence Status Footer */}
        <div className="p-4 border-t border-slate-200/60 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className={`flex items-center gap-1.5 ${subTextClass}`}>
              <Database className="w-3.5 h-3.5 text-emerald-500" />
              <span>{supabaseUser ? 'Supabase Cloud' : 'Local + Cloud Ready'}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
              {syncStatus}
            </span>
          </div>
          {supabaseUser ? (
            <div className="flex gap-1.5">
              <button
                onClick={handleManualCloudPush}
                className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
              >
                Sync Now
              </button>
              <button
                onClick={async () => {
                  await sbClient.signOut();
                  sbSessionRef.current = null;
                  setSupabaseUser(null);
                  setSyncStatus('Local Ready');
                }}
                className="py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className={`w-full py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                darkMode
                  ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Supabase Cloud Login</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        {/* Top Context Bar */}
        <div
          className={`sticky top-0 z-20 px-4 sm:px-8 py-3.5 border-b backdrop-blur flex flex-wrap items-center justify-between gap-3 ${
            darkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <label className={`text-xs font-semibold uppercase tracking-wider ${subTextClass}`}>
                Study Date:
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setAppState((p) => ({ ...p, selectedDate: e.target.value }))}
                className={`px-3 py-1.5 rounded-lg border text-sm font-medium ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setAppState((p) => ({ ...p, selectedDate: addDaysStr(p.selectedDate, -1) }))}
                className={`p-1.5 rounded-lg border ${darkMode ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setAppState((p) => ({ ...p, selectedDate: '2026-12-17', activeAttempt: 1 }))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20"
              >
                Day 1 (Dec 17)
              </button>
              <button
                onClick={() => setAppState((p) => ({ ...p, selectedDate: '2027-02-01', activeAttempt: 2 }))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20"
              >
                Attempt 2 Start (Feb 1)
              </button>
              <button
                onClick={() => setAppState((p) => ({ ...p, selectedDate: addDaysStr(p.selectedDate, 1) }))}
                className={`p-1.5 rounded-lg border ${darkMode ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-500/10 font-medium">
              Office: {appState.settings.workStart} – {appState.settings.workEnd}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
              <Clock className="w-3.5 h-3.5" />
              Evening Window: 3h ({appState.settings.studyStartTime} onwards)
            </span>
          </div>
        </div>

        {/* Page Body */}
        <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              appState={appState}
              setAppState={setAppState}
              metrics={metrics}
              currentScheduleItem={currentScheduleItem}
              nextScheduleItem={nextScheduleItem}
              pendingScheduleItems={pendingScheduleItems}
              dueRevisionsToday={dueRevisionsToday}
              todayBlocks={todayBlocks}
              runningBlockId={runningBlockId}
              timerMode={timerMode}
              setTimerMode={setTimerMode}
              onStartSession={handleStartSession}
              onPauseSession={handlePauseSession}
              onCompleteSession={handleCompleteSession}
              onMarkPending={handleMarkSessionPending}
              onSmartReschedule={handleSmartReschedule}
              onCompleteRevision={handleCompleteRevision}
              setActiveTab={setActiveTab}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetableView
              appState={appState}
              setAppState={setAppState}
              todayBlocks={todayBlocks}
              currentScheduleItem={currentScheduleItem}
              runningBlockId={runningBlockId}
              timerMode={timerMode}
              setTimerMode={setTimerMode}
              onStartSession={handleStartSession}
              onPauseSession={handlePauseSession}
              onCompleteSession={handleCompleteSession}
              onMarkPending={handleMarkSessionPending}
              onUpdateNotes={handleUpdateSessionNotes}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
              showToast={showToast}
            />
          )}

          {activeTab === 'calendar' && (
            <StudyCalendarView
              appState={appState}
              setAppState={setAppState}
              onSmartReschedule={handleSmartReschedule}
              onCompleteDay={handleCompleteScheduleDay}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
            />
          )}

          {(activeTab === 'attempt1' || activeTab === 'attempt2') && (
            <AttemptScheduleView
              attemptNum={activeTab === 'attempt1' ? 1 : 2}
              appState={appState}
              setAppState={setAppState}
              onSmartReschedule={handleSmartReschedule}
              onCompleteDay={handleCompleteScheduleDay}
              setActiveTab={setActiveTab}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'syllabus' && (
            <SyllabusTrackerView
              appState={appState}
              onUpdateTopic={handleUpdateTopic}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'practice' && (
            <PracticeTrackerView
              appState={appState}
              setAppState={setAppState}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
              showToast={showToast}
            />
          )}

          {activeTab === 'mocks' && (
            <MockTestTrackerView
              appState={appState}
              setAppState={setAppState}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
              showToast={showToast}
            />
          )}

          {activeTab === 'revisions' && (
            <RevisionPlannerView
              appState={appState}
              setAppState={setAppState}
              onCompleteRevision={handleCompleteRevision}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
              showToast={showToast}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              appState={appState}
              metrics={metrics}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsAndSetupView
              appState={appState}
              setAppState={setAppState}
              cardClass={cardClass}
              subTextClass={subTextClass}
              darkMode={darkMode}
              showToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Supabase Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${cardClass}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Supabase Cloud Authentication</h3>
              <button onClick={() => setAuthModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-500/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className={`text-xs mb-4 ${subTextClass}`}>
              Sign in with your Supabase project credentials to enable Row-Level Security (RLS) multi-device sync.
            </p>
            <form onSubmit={handleSupabaseAuth} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="aspirant@example.com"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                  className="text-indigo-500 font-semibold hover:underline"
                >
                  {authMode === 'login' ? 'Need an account? Sign Up' : 'Already have an account? Login'}
                </button>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
              >
                {authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. VIEW: DASHBOARD
// ============================================================================
function DashboardView({
  appState,
  setAppState,
  metrics,
  currentScheduleItem,
  nextScheduleItem,
  pendingScheduleItems,
  dueRevisionsToday,
  todayBlocks,
  runningBlockId,
  timerMode,
  setTimerMode,
  onStartSession,
  onPauseSession,
  onCompleteSession,
  onMarkPending,
  onSmartReschedule,
  onCompleteRevision,
  setActiveTab,
  cardClass,
  subTextClass,
  darkMode
}) {
  const activeBlock = todayBlocks.find((b) => b.id === runningBlockId) ||
    todayBlocks.find((b) => !b.isBreak && b.status !== 'Completed') ||
    todayBlocks[0];

  const weeklyChartData = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const dt = addDaysStr(appState.selectedDate, -i);
      const dayBlks = appState.sessionsByDate[dt] || {};
      const secs = Object.values(dayBlks).reduce((a, b) => a + (b.actualSeconds || 0), 0);
      arr.push({
        day: dt.slice(5),
        Actual: Number((secs / 3600).toFixed(2)),
        Target: 3.0
      });
    }
    return arr;
  }, [appState.selectedDate, appState.sessionsByDate]);

  const subjectProgressData = useMemo(() => {
    const sections = ['Logical Reasoning', 'Abstract Reasoning', 'Quantitative Aptitude', 'Verbal Ability & RC'];
    return sections.map((sec) => {
      const items = appState.syllabus.filter((s) => s.section === sec);
      const done = items.filter((s) => s.status === 'Completed').length;
      return {
        subject: sec === 'Verbal Ability & RC' ? 'VARC' : sec.split(' ')[0],
        full: sec,
        Completed: done,
        Total: items.length,
        Pct: items.length > 0 ? Math.round((done / items.length) * 100) : 0
      };
    });
  }, [appState.syllabus]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-700 p-6 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Attempt {appState.activeAttempt} •{' '}
                {currentScheduleItem
                  ? `${currentScheduleItem.week_label}: ${currentScheduleItem.phase_label}`
                  : appState.activeAttempt === 1
                  ? 'Jan 28–30, 2027 Target Window'
                  : 'Apr 1–3, 2027 Target Window'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {appState.settings.studentName}
            </h2>
            <p className="text-indigo-100 text-sm">
              {formatDisplayDate(appState.selectedDate)} • Working Professional Track (3 hrs/evening, 8:15 PM – 11:30 PM)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-3 rounded-xl bg-white/15 backdrop-blur-sm text-center min-w-[125px]">
              <div className="text-2xl font-extrabold">
                {metrics.diffDays >= 0 ? `${metrics.diffDays}d` : 'Completed'}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-indigo-100">
                To Attempt {appState.activeAttempt} ({metrics.targetExamDate.slice(5)})
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => setAppState((p) => ({ ...p, activeAttempt: p.activeAttempt === 1 ? 2 : 1 }))}
                className="px-3.5 py-2 rounded-xl bg-white text-indigo-700 font-semibold text-xs hover:bg-indigo-50 transition-colors"
              >
                Switch to Attempt {appState.activeAttempt === 1 ? '2 (Apr 2027)' : '1 (Jan 2027)'}
              </button>
              <button
                onClick={() => setActiveTab('timetable')}
                className="px-3.5 py-2 rounded-xl bg-indigo-950/40 hover:bg-indigo-950/60 text-white font-semibold text-xs border border-white/20"
              >
                Open Full Evening Timer
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 6 KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Overall Syllabus</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold">{metrics.syllabusPct}%</span>
            <span className="text-xs text-indigo-500 font-semibold">
              {metrics.completedTopics}/{metrics.totalTopics}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${metrics.syllabusPct}%` }} />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Today&apos;s Progress</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold">{metrics.todayPct}%</span>
            <span className="text-xs text-emerald-500 font-semibold">
              {metrics.completedBlocks}/{metrics.totalStudyBlocks} blocks
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${metrics.todayPct}%` }} />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Total Study Hours</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold">{metrics.totalStudyHours}h</span>
            <span className={`text-xs ${subTextClass}`}>{metrics.remainingTodayMins}m left today</span>
          </div>
          <div className="mt-2 text-[11px] text-indigo-500 font-medium">3.0h daily target</div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Current Streak</div>
          <div className="mt-1.5 flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-500" />
            <span className="text-2xl font-bold">{metrics.streak}d</span>
          </div>
          <div className={`mt-2 text-[11px] ${subTextClass}`}>Consistent evening habit</div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Pending Topics</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold">{pendingScheduleItems.length}</span>
            <span className="text-xs text-amber-500 font-semibold">Carry-over</span>
          </div>
          <div className={`mt-2 text-[11px] ${subTextClass}`}>Smart rescheduler ready</div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className={`text-xs font-medium ${subTextClass}`}>Upcoming Mock</div>
          <div className="mt-1.5 text-sm font-bold truncate">
            {metrics.upcomingMock ? formatDisplayDate(metrics.upcomingMock.scheduled_date) : 'All Mocks Done'}
          </div>
          <div className="mt-2 text-[11px] text-violet-500 font-medium truncate">
            {metrics.upcomingMock ? metrics.upcomingMock.revision_focus : 'Ready for Exam Day'}
          </div>
        </div>
      </div>

      {/* Main Smart Planner Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 p-5 rounded-2xl border ${cardClass} flex flex-col justify-between`}>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                {runningBlockId ? 'ACTIVE STUDY TIMER' : 'CURRENT EVENING BLOCK'}
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  onClick={() => setTimerMode(timerMode === 'countdown' ? 'stopwatch' : 'countdown')}
                  className={`px-2.5 py-1 rounded-lg border font-medium ${
                    darkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  Mode: {timerMode === 'countdown' ? 'Countdown' : 'Stopwatch'}
                </button>
              </div>
            </div>

            {activeBlock && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
                <div className="space-y-1">
                  <div className={`text-xs font-semibold ${subTextClass}`}>
                    {activeBlock.start} – {activeBlock.end} ({activeBlock.duration} mins)
                  </div>
                  <h3 className="text-xl font-bold">{activeBlock.subject}</h3>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                    Topic: {activeBlock.topic}
                  </p>
                  <p className={`text-xs ${subTextClass}`}>{activeBlock.objective}</p>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-2">
                  <div className="text-3xl sm:text-4xl font-mono font-extrabold tracking-tight tabular-nums">
                    {timerMode === 'countdown'
                      ? formatSeconds(Math.max(0, activeBlock.duration * 60 - (activeBlock.actualSeconds || 0)))
                      : formatSeconds(activeBlock.actualSeconds || 0)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {runningBlockId === activeBlock.id ? (
                      <button
                        onClick={onPauseSession}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    ) : (
                      <button
                        onClick={() => onStartSession(activeBlock.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700"
                      >
                        <Play className="w-3.5 h-3.5" /> Start Session
                      </button>
                    )}
                    <button
                      onClick={() => onCompleteSession(activeBlock)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {currentScheduleItem && (
            <div className={`mt-4 pt-4 border-t grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
              <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                <div className={`text-[10px] font-bold uppercase ${subTextClass}`}>LR (50m)</div>
                <div className="font-semibold mt-0.5 line-clamp-1">{currentScheduleItem.lr_topic}</div>
              </div>
              <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                <div className={`text-[10px] font-bold uppercase ${subTextClass}`}>QA (50m)</div>
                <div className="font-semibold mt-0.5 line-clamp-1">{currentScheduleItem.qa_topic}</div>
              </div>
              <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                <div className={`text-[10px] font-bold uppercase ${subTextClass}`}>VARC (35m)</div>
                <div className="font-semibold mt-0.5 line-clamp-1">{currentScheduleItem.varc_topic}</div>
              </div>
              <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                <div className={`text-[10px] font-bold uppercase ${subTextClass}`}>AR (20m)</div>
                <div className="font-semibold mt-0.5 line-clamp-1">{currentScheduleItem.ar_topic}</div>
              </div>
            </div>
          )}
        </div>

        <div className={`p-5 rounded-2xl border ${cardClass} flex flex-col justify-between`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                <ArrowRight className="w-3.5 h-3.5" />
                Next Recommended
              </span>
              {nextScheduleItem && (
                <span className={`text-xs ${subTextClass}`}>{formatDisplayDate(nextScheduleItem.scheduled_date)}</span>
              )}
            </div>

            {nextScheduleItem ? (
              <div className="space-y-2.5">
                <div className="text-sm font-bold">{nextScheduleItem.phase_label}</div>
                <ul className="space-y-1.5 text-xs">
                  <li className="flex justify-between gap-2">
                    <span className={subTextClass}>Logical:</span>
                    <span className="font-semibold text-right">{nextScheduleItem.lr_topic}</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span className={subTextClass}>Quant:</span>
                    <span className="font-semibold text-right">{nextScheduleItem.qa_topic}</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span className={subTextClass}>English:</span>
                    <span className="font-semibold text-right">{nextScheduleItem.varc_topic}</span>
                  </li>
                  <li className="flex justify-between gap-2">
                    <span className={subTextClass}>Abstract:</span>
                    <span className="font-semibold text-right">{nextScheduleItem.ar_topic}</span>
                  </li>
                </ul>
              </div>
            ) : (
              <p className={`text-xs ${subTextClass}`}>
                You are caught up with the scheduled topics for this attempt! Use extra time for mock analysis.
              </p>
            )}
          </div>

          {nextScheduleItem && (
            <button
              onClick={() =>
                setAppState((p) => ({ ...p, selectedDate: nextScheduleItem.scheduled_date }))
              }
              className="mt-4 w-full py-2 px-3 rounded-xl bg-violet-600/10 text-violet-600 dark:text-violet-400 hover:bg-violet-600/20 text-xs font-bold transition-colors"
            >
              Finished Early? Advance to Next Topic →
            </button>
          )}
        </div>
      </div>

      {/* Today's Timetable Compact + Pending Queue + Today's Revisions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 p-5 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-base">Today&apos;s Evening Timetable</h3>
              <p className={`text-xs ${subTextClass}`}>3 Hours • Designed after 7:00 PM office wrap-up</p>
            </div>
            <button
              onClick={() => setActiveTab('timetable')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Edit Timings & Notes →
            </button>
          </div>
          <div className="space-y-2">
            {todayBlocks.map((blk) => (
              <div
                key={blk.id}
                className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-xs ${
                  blk.isBreak
                    ? darkMode
                      ? 'bg-slate-800/40 border-slate-800 text-slate-400'
                      : 'bg-slate-50 border-slate-200/70 text-slate-500'
                    : blk.status === 'Completed'
                    ? darkMode
                      ? 'bg-emerald-950/20 border-emerald-900/50'
                      : 'bg-emerald-50/70 border-emerald-200'
                    : darkMode
                    ? 'bg-slate-800/70 border-slate-700/70'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono font-semibold shrink-0">
                    {blk.start}–{blk.end}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold truncate">{blk.subject}</div>
                    {!blk.isBreak && (
                      <div className={`truncate ${subTextClass}`}>{blk.topic}</div>
                    )}
                  </div>
                </div>

                {!blk.isBreak && (
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                        blk.status === 'Completed'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : blk.status === 'Pending'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      {blk.status}
                    </span>
                    {blk.status !== 'Completed' && (
                      <>
                        <button
                          onClick={() => onStartSession(blk.id)}
                          className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                          title="Start Timer"
                        >
                          <Play className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onCompleteSession(blk)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          title="Mark Completed"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onMarkPending(blk)}
                          className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:bg-amber-500/30"
                          title="Mark Pending"
                        >
                          <AlertCircle className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className={`p-5 rounded-2xl border ${cardClass}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                Pending Topic Queue ({pendingScheduleItems.length})
              </h3>
            </div>
            {pendingScheduleItems.length === 0 ? (
              <p className={`text-xs ${subTextClass}`}>
                Zero backlog! Every past study day is on track.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {pendingScheduleItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border text-xs space-y-2 ${
                      darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-amber-50/50 border-amber-200/80'
                    }`}
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{formatDisplayDate(item.scheduled_date)}</span>
                      <span className="text-amber-600 dark:text-amber-400">Pending</span>
                    </div>
                    <div className={`line-clamp-2 ${subTextClass}`}>
                      {item.lr_topic} • {item.qa_topic}
                    </div>
                    <button
                      onClick={() => onSmartReschedule(item.id)}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Smart Reschedule (Balanced)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`p-5 rounded-2xl border ${cardClass}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-indigo-500" />
                Today&apos;s Revisions ({dueRevisionsToday.length})
              </h3>
              <button
                onClick={() => setActiveTab('revisions')}
                className="text-xs text-indigo-500 font-semibold hover:underline"
              >
                All
              </button>
            </div>
            {dueRevisionsToday.length === 0 ? (
              <p className={`text-xs ${subTextClass}`}>
                No spaced-repetition revisions due today. Complete syllabus topics to auto-schedule reviews!
              </p>
            ) : (
              <div className="space-y-2">
                {dueRevisionsToday.slice(0, 4).map((rev) => (
                  <div
                    key={rev.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{rev.topic_name}</div>
                      <div className={`text-[11px] ${subTextClass}`}>
                        Round {rev.revision_round} (+{rev.interval_days}d) • Due {rev.due_date}
                      </div>
                    </div>
                    <button
                      onClick={() => onCompleteRevision(rev.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold shrink-0 hover:bg-emerald-700"
                    >
                      Done
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dashboard Mini Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-sm mb-1">Weekly Study Hours (Actual vs 3h Target)</h3>
          <p className={`text-xs mb-4 ${subTextClass}`}>Last 7 days ending {formatDisplayDate(appState.selectedDate)}</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="h" />
                <Tooltip />
                <Bar dataKey="Actual" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-sm mb-1">Subject-Wise Syllabus Completion</h3>
          <p className={`text-xs mb-4 ${subTextClass}`}>Across all 55 core MAH MBA CET topics</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectProgressData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <YAxis dataKey="subject" type="category" width={60} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="Pct" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. VIEW: DAILY INTERACTIVE TIMETABLE
// ============================================================================
function TimetableView({
  appState,
  setAppState,
  todayBlocks,
  currentScheduleItem,
  runningBlockId,
  timerMode,
  setTimerMode,
  onStartSession,
  onPauseSession,
  onCompleteSession,
  onMarkPending,
  onUpdateNotes,
  cardClass,
  subTextClass,
  darkMode,
  showToast
}) {
  const [editingTimings, setEditingTimings] = useState(false);

  const handleBlockTimeChange = (blockId, field, value) => {
    setAppState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        timetableBlocks: prev.settings.timetableBlocks.map((b) =>
          b.id === blockId ? { ...b, [field]: value } : b
        )
      }
    }));
  };

  const resetDefaultTimings = () => {
    setAppState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        timetableBlocks: DEFAULT_TIMETABLE_BLOCKS
      }
    }));
    showToast('Restored default 8:15 PM – 11:30 PM timetable.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Daily Study Timetable</h2>
          <p className={`text-sm ${subTextClass}`}>
            {formatDisplayDate(appState.selectedDate)} • Total Study Time: 3 Hours (180 mins) + 15 mins Micro-Breaks
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTimerMode(timerMode === 'countdown' ? 'stopwatch' : 'countdown')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
              darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            Timer Mode: {timerMode === 'countdown' ? 'Countdown' : 'Stopwatch'}
          </button>
          <button
            onClick={() => setEditingTimings(!editingTimings)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editingTimings ? 'Done Editing Timings' : 'Edit Study Timings'}
          </button>
          {editingTimings && (
            <button
              onClick={resetDefaultTimings}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              Reset Default
            </button>
          )}
        </div>
      </div>

      {currentScheduleItem && (
        <div className={`p-4 rounded-2xl border ${cardClass} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <span className="text-xs font-bold uppercase text-indigo-500">
              Attempt {appState.activeAttempt} • {currentScheduleItem.week_label}
            </span>
            <div className="font-bold text-base">{currentScheduleItem.phase_label}</div>
          </div>
          <div className={`text-xs ${subTextClass}`}>
            Changing block timings preserves your date-wise topic schedule automatically.
          </div>
        </div>
      )}

      <div className="space-y-4">
        {todayBlocks.map((blk) => {
          const isRunning = runningBlockId === blk.id;
          const remainingSecs = Math.max(0, blk.duration * 60 - (blk.actualSeconds || 0));

          if (blk.isBreak) {
            return (
              <div
                key={blk.id}
                className={`px-5 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  darkMode ? 'bg-slate-900/50 border-slate-800 text-slate-400' : 'bg-slate-100/80 border-slate-200 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-3">
                  {editingTimings ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="time"
                        value={blk.start}
                        onChange={(e) => handleBlockTimeChange(blk.id, 'start', e.target.value)}
                        className="px-2 py-1 rounded border text-xs bg-transparent"
                      />
                      <span>–</span>
                      <input
                        type="time"
                        value={blk.end}
                        onChange={(e) => handleBlockTimeChange(blk.id, 'end', e.target.value)}
                        className="px-2 py-1 rounded border text-xs bg-transparent"
                      />
                    </div>
                  ) : (
                    <span className="font-mono font-bold">
                      {blk.start} – {blk.end}
                    </span>
                  )}
                  <span className="font-semibold">{blk.subject} ({blk.duration} mins)</span>
                </div>
                <span>{blk.objective}</span>
              </div>
            );
          }

          return (
            <div
              key={blk.id}
              className={`p-5 rounded-2xl border transition-all ${cardClass} ${
                isRunning ? 'ring-2 ring-indigo-500' : ''
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {editingTimings ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={blk.start}
                          onChange={(e) => handleBlockTimeChange(blk.id, 'start', e.target.value)}
                          className={`px-2 py-1 rounded-lg border text-xs ${
                            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-300'
                          }`}
                        />
                        <span>–</span>
                        <input
                          type="time"
                          value={blk.end}
                          onChange={(e) => handleBlockTimeChange(blk.id, 'end', e.target.value)}
                          className={`px-2 py-1 rounded-lg border text-xs ${
                            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-300'
                          }`}
                        />
                        <input
                          type="number"
                          min={5}
                          max={120}
                          value={blk.duration}
                          onChange={(e) =>
                            handleBlockTimeChange(blk.id, 'duration', Number(e.target.value) || 30)
                          }
                          className={`w-16 px-2 py-1 rounded-lg border text-xs ${
                            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-300'
                          }`}
                        />
                        <span className="text-xs">min</span>
                      </div>
                    ) : (
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        {blk.start} – {blk.end} ({blk.duration} mins)
                      </span>
                    )}

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        blk.status === 'Completed'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : blk.status === 'Pending'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : blk.status === 'In Progress'
                          ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                          : 'bg-slate-500/15 text-slate-500'
                      }`}
                    >
                      {blk.status}
                    </span>

                    <span className={`text-xs ${subTextClass}`}>
                      Target: {blk.plannedQuestions} Qs
                    </span>
                  </div>

                  <h3 className="text-lg font-bold">{blk.subject}</h3>
                  <div className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                    Today&apos;s Topic: {blk.topic}
                  </div>
                  <p className={`text-xs ${subTextClass}`}>
                    Learning Objective: {blk.objective}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3">
                  <div className="text-right">
                    <div className="text-2xl font-mono font-extrabold tabular-nums">
                      {timerMode === 'countdown'
                        ? formatSeconds(remainingSecs)
                        : formatSeconds(blk.actualSeconds || 0)}
                    </div>
                    <div className={`text-[11px] ${subTextClass}`}>
                      Actual Spent: {Math.round((blk.actualSeconds || 0) / 60)}m / {blk.duration}m
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isRunning ? (
                      <button
                        onClick={onPauseSession}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold flex items-center gap-1 hover:bg-amber-400"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    ) : (
                      <button
                        onClick={() => onStartSession(blk.id)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1 hover:bg-indigo-700"
                      >
                        <Play className="w-3.5 h-3.5" /> Start Session
                      </button>
                    )}

                    <button
                      onClick={() => onCompleteSession(blk)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete Session
                    </button>

                    <button
                      onClick={() => onMarkPending(blk)}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-1 hover:bg-amber-500/25"
                    >
                      <AlertCircle className="w-3.5 h-3.5" /> Mark Pending
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800">
                <input
                  type="text"
                  value={blk.notes}
                  onChange={(e) => onUpdateNotes(blk.id, e.target.value)}
                  placeholder={`Personal notes, formulas, or mistakes for ${blk.subject}...`}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${
                    darkMode
                      ? 'bg-slate-800/60 border-slate-700 text-slate-100 placeholder-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 8. VIEW: ATTEMPT 1 (42 DAYS) & ATTEMPT 2 (59 DAYS) DATE-WISE SCHEDULES
// ============================================================================
function AttemptScheduleView({
  attemptNum,
  appState,
  setAppState,
  onSmartReschedule,
  onCompleteDay,
  setActiveTab,
  cardClass,
  subTextClass,
  darkMode
}) {
  const [weekFilter, setWeekFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const attemptItems = useMemo(() => {
    return appState.schedule
      .filter((s) => s.attempt_number === attemptNum)
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  }, [appState.schedule, attemptNum]);

  const weeks = useMemo(() => {
    const set = new Set(attemptItems.map((i) => i.week_label));
    return ['All', ...Array.from(set)];
  }, [attemptItems]);

  const filteredItems = useMemo(() => {
    return attemptItems.filter((item) => {
      if (weekFilter !== 'All' && item.week_label !== weekFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const blob = `${item.lr_topic} ${item.qa_topic} ${item.varc_topic} ${item.ar_topic} ${item.phase_label}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [attemptItems, weekFilter, statusFilter, searchQuery]);

  const completedCount = attemptItems.filter((i) => i.status === 'Completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-bold mb-1">
            {attemptNum === 1
              ? 'Dec 17, 2026 – Jan 27, 2027 (42 Days) • Exam Window: Jan 28–30, 2027'
              : 'Feb 1, 2027 – Mar 31, 2027 (59 Days) • Exam Window: Apr 1–3, 2027'}
          </div>
          <h2 className="text-2xl font-bold">
            {attemptNum === 1
              ? 'Attempt 1 – January 2027 Preparation Plan'
              : 'Attempt 2 – April 2027 Score Booster Plan'}
          </h2>
          <p className={`text-sm ${subTextClass}`}>
            {attemptNum === 1
              ? 'Complete 6-week beginner-to-mock roadmap designed for 3 hours/evening.'
              : 'Distinct 8-week plan focused on Attempt 1 autopsy, speed & accuracy, and 17+ full mocks.'}
          </p>
        </div>

        <div className={`px-4 py-3 rounded-2xl border ${cardClass} flex items-center gap-4`}>
          <div>
            <div className={`text-xs ${subTextClass}`}>Plan Progress</div>
            <div className="text-xl font-bold">
              {completedCount} / {attemptItems.length} Days
            </div>
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {attemptItems.length > 0 ? Math.round((completedCount / attemptItems.length) * 100) : 0}%
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className={`p-4 rounded-2xl border ${cardClass} flex flex-wrap items-center gap-3`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className={`w-4 h-4 absolute left-3 top-2.5 ${subTextClass}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topic (e.g., Puzzles, Percentages, Mock Test)..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          />
        </div>

        <select
          value={weekFilter}
          onChange={(e) => setWeekFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs font-medium ${
            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          {weeks.map((w) => (
            <option key={w} value={w}>
              {w === 'All' ? 'All Weeks' : w}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs font-medium ${
            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <option value="All">All Statuses</option>
          <option value="Scheduled">Scheduled</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      {/* Date-wise Cards */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const isSelected = item.scheduled_date === appState.selectedDate;
          return (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all ${cardClass} ${
                isSelected ? 'ring-2 ring-indigo-500' : ''
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{formatDisplayDate(item.scheduled_date)}</span>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
                      {item.week_label} • {item.phase_label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.activity_type === 'Mock Test'
                          ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400'
                          : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.activity_type} ({item.expected_minutes}m)
                    </span>
                    {item.rescheduled_count > 0 && (
                      <span className="text-[11px] text-amber-500 font-medium">
                        (Moved from {item.original_date})
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 pt-2 text-xs">
                    <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                      <span className={`font-bold ${subTextClass}`}>LR: </span>
                      <span>{item.lr_topic}</span>
                    </div>
                    <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                      <span className={`font-bold ${subTextClass}`}>QA: </span>
                      <span>{item.qa_topic}</span>
                    </div>
                    <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                      <span className={`font-bold ${subTextClass}`}>VARC: </span>
                      <span>{item.varc_topic}</span>
                    </div>
                    <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50'}`}>
                      <span className={`font-bold ${subTextClass}`}>AR: </span>
                      <span>{item.ar_topic}</span>
                    </div>
                  </div>
                  <div className={`text-xs pt-1 ${subTextClass}`}>
                    <strong>Revision & Analysis (25m):</strong> {item.revision_focus}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      item.status === 'Completed'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : item.status === 'Pending'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-slate-500/15 text-slate-500'
                    }`}
                  >
                    {item.status}
                  </span>

                  <button
                    onClick={() => {
                      setAppState((p) => ({
                        ...p,
                        selectedDate: item.scheduled_date,
                        activeAttempt: attemptNum
                      }));
                      setActiveTab('timetable');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    Open Day
                  </button>

                  {item.status !== 'Completed' && (
                    <>
                      <button
                        onClick={() => onCompleteDay(item.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-600/25"
                      >
                        Done
                      </button>
                      <button
                        onClick={() => onSmartReschedule(item.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-semibold hover:bg-amber-500/25"
                        title="Smart Reschedule"
                      >
                        Reschedule
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 9. VIEW: STUDY CALENDAR (DAILY, WEEKLY, MONTHLY MODES)
// ============================================================================
function StudyCalendarView({
  appState,
  setAppState,
  onSmartReschedule,
  onCompleteDay,
  cardClass,
  subTextClass,
  darkMode
}) {
  const [viewMode, setViewMode] = useState('monthly');
  const [currentMonth, setCurrentMonth] = useState(() => appState.selectedDate.slice(0, 7));

  const monthDays = useMemo(() => {
    const [y, m] = currentMonth.split('-').map(Number);
    const firstDayWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const sched = appState.schedule.filter((s) => s.scheduled_date === dateStr);
      cells.push({ dateStr, dayNum: d, schedules: sched });
    }
    return cells;
  }, [currentMonth, appState.schedule]);

  const weekDays = useMemo(() => {
    const arr = [];
    for (let i = -3; i <= 3; i++) {
      const dt = addDaysStr(appState.selectedDate, i);
      arr.push({
        dateStr: dt,
        schedules: appState.schedule.filter((s) => s.scheduled_date === dt)
      });
    }
    return arr;
  }, [appState.selectedDate, appState.schedule]);

  const shiftMonth = (delta) => {
    const [y, m] = currentMonth.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCurrentMonth(next.toISOString().slice(0, 7));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Study Calendar</h2>
          <p className={`text-sm ${subTextClass}`}>
            Switch between Daily, Weekly, and Monthly views across Dec 2026 – Apr 2027
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className={`p-1 rounded-xl flex text-xs font-semibold ${darkMode ? 'bg-slate-800' : 'bg-slate-200/70'}`}>
            {['daily', 'weekly', 'monthly'].map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg capitalize ${
                  viewMode === m ? 'bg-indigo-600 text-white' : subTextClass
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewMode === 'monthly' && (
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h3 className="text-lg font-bold min-w-[140px] text-center">{currentMonth}</h3>
              <button
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-xl border border-slate-300 dark:border-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['2026-12', '2027-01', '2027-02', '2027-03', '2027-04'].map((ym) => (
                <button
                  key={ym}
                  onClick={() => setCurrentMonth(ym)}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    currentMonth === ym
                      ? 'bg-indigo-600 text-white'
                      : darkMode
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {ym}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold mb-2 text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthDays.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-24 rounded-xl opacity-30" />;
              const isSelected = cell.dateStr === appState.selectedDate;
              const isExam1 = cell.dateStr >= appState.settings.attempt1WindowStart && cell.dateStr <= appState.settings.attempt1WindowEnd;
              const isExam2 = cell.dateStr >= appState.settings.attempt2WindowStart && cell.dateStr <= appState.settings.attempt2WindowEnd;

              return (
                <button
                  key={cell.dateStr}
                  onClick={() => setAppState((p) => ({ ...p, selectedDate: cell.dateStr }))}
                  className={`h-24 p-2 rounded-xl border text-left flex flex-col justify-between transition-all overflow-hidden ${
                    isSelected
                      ? 'ring-2 ring-indigo-500 border-indigo-500'
                      : darkMode
                      ? 'border-slate-800 bg-slate-800/40 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-bold">{cell.dayNum}</span>
                    {cell.schedules[0] && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          cell.schedules[0].status === 'Completed'
                            ? 'bg-emerald-500'
                            : cell.schedules[0].activity_type === 'Mock Test'
                            ? 'bg-purple-500'
                            : 'bg-indigo-500'
                        }`}
                      />
                    )}
                  </div>

                  {isExam1 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-500 truncate">
                      CET Attempt 1
                    </span>
                  )}
                  {isExam2 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-500 truncate">
                      CET Attempt 2
                    </span>
                  )}

                  {cell.schedules[0] && (
                    <div className="space-y-0.5 w-full">
                      <div className="text-[10px] font-semibold truncate text-indigo-600 dark:text-indigo-400">
                        {cell.schedules[0].lr_topic}
                      </div>
                      <div className={`text-[10px] truncate ${subTextClass}`}>
                        {cell.schedules[0].qa_topic}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((wd) => (
            <div
              key={wd.dateStr}
              onClick={() => setAppState((p) => ({ ...p, selectedDate: wd.dateStr }))}
              className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${cardClass} ${
                wd.dateStr === appState.selectedDate ? 'ring-2 ring-indigo-500' : ''
              }`}
            >
              <div className="text-xs font-bold mb-2">{formatDisplayDate(wd.dateStr)}</div>
              {wd.schedules.length === 0 ? (
                <div className={`text-xs ${subTextClass}`}>Buffer / Self-Study</div>
              ) : (
                wd.schedules.map((s) => (
                  <div key={s.id} className="space-y-1.5 text-xs">
                    <span className="inline-block px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-500 font-semibold text-[10px]">
                      Attempt {s.attempt_number} • {s.status}
                    </span>
                    <div className="font-semibold">LR: {s.lr_topic}</div>
                    <div>QA: {s.qa_topic}</div>
                    <div>VARC: {s.varc_topic}</div>
                    <div>AR: {s.ar_topic}</div>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      )}

      {viewMode === 'daily' && (
        <div className={`p-6 rounded-2xl border ${cardClass}`}>
          <h3 className="text-lg font-bold mb-3">{formatDisplayDate(appState.selectedDate)}</h3>
          {appState.schedule.filter((s) => s.scheduled_date === appState.selectedDate).length === 0 ? (
            <p className={`text-sm ${subTextClass}`}>
              No fixed curriculum block on this date. Great window to clear Pending topics or take a sectional test!
            </p>
          ) : (
            appState.schedule
              .filter((s) => s.scheduled_date === appState.selectedDate)
              .map((s) => (
                <div key={s.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-indigo-500">
                        Attempt {s.attempt_number} • {s.week_label}
                      </span>
                      <h4 className="text-xl font-bold">{s.phase_label}</h4>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => onCompleteDay(s.id)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Mark Day Completed
                      </button>
                      <button
                        onClick={() => onSmartReschedule(s.id)}
                        className="px-3.5 py-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold"
                      >
                        Smart Reschedule
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className={`p-3 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                      <strong>Logical Reasoning (50m):</strong> {s.lr_topic}
                    </div>
                    <div className={`p-3 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                      <strong>Quantitative Aptitude (50m):</strong> {s.qa_topic}
                    </div>
                    <div className={`p-3 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                      <strong>Verbal Ability & RC (35m):</strong> {s.varc_topic}
                    </div>
                    <div className={`p-3 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                      <strong>Abstract Reasoning (20m):</strong> {s.ar_topic}
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 10. VIEW: SYLLABUS TRACKER (4 SECTIONS, 55 TOPICS, AUTO-REVISIONS)
// ============================================================================
function SyllabusTrackerView({ appState, onUpdateTopic, cardClass, subTextClass, darkMode }) {
  const [selectedSection, setSelectedSection] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const sections = ['Logical Reasoning', 'Abstract Reasoning', 'Quantitative Aptitude', 'Verbal Ability & RC'];

  const filteredTopics = useMemo(() => {
    return appState.syllabus.filter((t) => {
      if (selectedSection !== 'All' && t.section !== selectedSection) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (search && !t.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [appState.syllabus, selectedSection, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Syllabus Tracker</h2>
          <p className={`text-sm ${subTextClass}`}>
            Track all 55 MAH MBA CET topics. Marking a topic &ldquo;Completed&rdquo; auto-schedules +1d, +3d, +7d, and +14d revisions.
          </p>
        </div>
      </div>

      {/* Section Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {sections.map((sec) => {
          const items = appState.syllabus.filter((t) => t.section === sec);
          const done = items.filter((t) => t.status === 'Completed').length;
          const pct = Math.round((done / items.length) * 100);
          return (
            <button
              key={sec}
              onClick={() => setSelectedSection(selectedSection === sec ? 'All' : sec)}
              className={`p-4 rounded-2xl border text-left transition-all ${cardClass} ${
                selectedSection === sec ? 'ring-2 ring-indigo-500' : ''
              }`}
            >
              <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{sec}</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold">{pct}%</span>
                <span className={`text-xs ${subTextClass}`}>
                  {done}/{items.length} topics
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filters */}
      <div className={`p-4 rounded-2xl border ${cardClass} flex flex-wrap items-center gap-3`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className={`w-4 h-4 absolute left-3 top-2.5 ${subTextClass}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter syllabus topics..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs font-medium ${
            darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <option value="All">All Statuses</option>
          <option value="Not Started">Not Started</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Needs Revision">Needs Revision</option>
        </select>
      </div>

      {/* Topics List */}
      <div className="space-y-3">
        {filteredTopics.map((topic) => (
          <div key={topic.code} className={`p-4 rounded-2xl border ${cardClass}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 min-w-[220px]">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-500/10 font-bold">
                    {topic.code}
                  </span>
                  <span className={`text-xs ${subTextClass}`}>{topic.section}</span>
                </div>
                <h4 className="font-bold text-base">{topic.name}</h4>
                <div className={`text-[11px] ${subTextClass}`}>
                  Started: {topic.date_started || '—'} • Completed: {topic.date_completed || '—'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className={`block text-[10px] font-bold uppercase mb-1 ${subTextClass}`}>Status</label>
                  <select
                    value={topic.status}
                    onChange={(e) => onUpdateTopic(topic.code, { status: e.target.value })}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                      topic.status === 'Completed'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                        : topic.status === 'Needs Revision'
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Needs Revision">Needs Revision</option>
                  </select>
                </div>

                <div>
                  <label className={`block text-[10px] font-bold uppercase mb-1 ${subTextClass}`}>
                    Confidence (1–5)
                  </label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => onUpdateTopic(topic.code, { confidence: lvl })}
                        className={`w-6 h-7 rounded-lg text-xs font-bold ${
                          topic.confidence >= lvl
                            ? 'bg-indigo-600 text-white'
                            : darkMode
                            ? 'bg-slate-800 text-slate-400'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={`block text-[10px] font-bold uppercase mb-1 ${subTextClass}`}>
                    Qs Practised
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={topic.questions_practised}
                    onChange={(e) =>
                      onUpdateTopic(topic.code, { questions_practised: Number(e.target.value) || 0 })
                    }
                    className={`w-20 px-2.5 py-1.5 rounded-xl border text-xs ${
                      darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block text-[10px] font-bold uppercase mb-1 ${subTextClass}`}>
                    Accuracy %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={topic.accuracy_pct}
                    onChange={(e) =>
                      onUpdateTopic(topic.code, { accuracy_pct: Number(e.target.value) || 0 })
                    }
                    className={`w-20 px-2.5 py-1.5 rounded-xl border text-xs ${
                      darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="mt-3">
              <input
                type="text"
                value={topic.notes}
                onChange={(e) => onUpdateTopic(topic.code, { notes: e.target.value })}
                placeholder="Personal notes, key shortcuts, or trap reminders..."
                className={`w-full px-3 py-1.5 rounded-xl border text-xs ${
                  darkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 11. VIEW: PRACTICE TRACKER
// ============================================================================
function PracticeTrackerView({ appState, setAppState, cardClass, subTextClass, darkMode, showToast }) {
  const [form, setForm] = useState({
    practice_date: appState.selectedDate,
    subject: 'Logical Reasoning',
    topic: 'Series and Patterns',
    attempted: 20,
    correct: 16,
    incorrect: 4,
    unanswered: 0,
    time_taken_minutes: 25
  });

  const availableTopics = useMemo(() => {
    return appState.syllabus.filter((s) => s.section === form.subject);
  }, [appState.syllabus, form.subject]);

  const handleSubjectChange = (sub) => {
    const firstTopic = appState.syllabus.find((s) => s.section === sub)?.name || '';
    setForm((p) => ({ ...p, subject: sub, topic: firstTopic }));
  };

  const calculatedAccuracy =
    form.attempted > 0 ? ((form.correct / form.attempted) * 100).toFixed(1) : '0.0';

  const handleAddPractice = (e) => {
    e.preventDefault();
    const acc = form.attempted > 0 ? Number(((form.correct / form.attempted) * 100).toFixed(1)) : 0;
    const newRecord = {
      id: `pr-${Date.now()}`,
      ...form,
      accuracy_pct: acc
    };

    setAppState((prev) => {
      const updatedSyllabus = prev.syllabus.map((t) => {
        if (t.section === form.subject && t.name === form.topic) {
          const totalQs = (t.questions_practised || 0) + Number(form.attempted);
          return {
            ...t,
            questions_practised: totalQs,
            accuracy_pct: acc,
            status: t.status === 'Not Started' ? 'In Progress' : t.status,
            date_started: t.date_started || form.practice_date
          };
        }
        return t;
      });

      return {
        ...prev,
        practiceRecords: [newRecord, ...prev.practiceRecords],
        syllabus: updatedSyllabus
      };
    });

    showToast(`Logged ${form.attempted} questions (${acc}% accuracy)!`);
  };

  const handleDeleteRecord = (id) => {
    setAppState((prev) => ({
      ...prev,
      practiceRecords: prev.practiceRecords.filter((r) => r.id !== id)
    }));
    showToast('Practice entry deleted.', 'info');
  };

  const subjectSummary = useMemo(() => {
    const subs = ['Logical Reasoning', 'Abstract Reasoning', 'Quantitative Aptitude', 'Verbal Ability & RC'];
    return subs.map((s) => {
      const recs = appState.practiceRecords.filter((r) => r.subject === s);
      const att = recs.reduce((a, b) => a + Number(b.attempted), 0);
      const cor = recs.reduce((a, b) => a + Number(b.correct), 0);
      return {
        subject: s === 'Verbal Ability & RC' ? 'VARC' : s.split(' ')[0],
        Attempted: att,
        Accuracy: att > 0 ? Math.round((cor / att) * 100) : 0
      };
    });
  }, [appState.practiceRecords]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Daily Practice Tracker</h2>
        <p className={`text-sm ${subTextClass}`}>
          Log daily question sets to automatically compute topic accuracy and sync with your Syllabus Tracker.
        </p>
      </div>

      {/* Add Practice Log Form */}
      <form onSubmit={handleAddPractice} className={`p-5 rounded-2xl border ${cardClass} space-y-4`}>
        <h3 className="font-bold text-base">Log Question Practice Set</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Date</label>
            <input
              type="date"
              required
              value={form.practice_date}
              onChange={(e) => setForm({ ...form, practice_date: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Subject</label>
            <select
              value={form.subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <option>Logical Reasoning</option>
              <option>Abstract Reasoning</option>
              <option>Quantitative Aptitude</option>
              <option>Verbal Ability & RC</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Topic</label>
            <select
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              {availableTopics.map((t) => (
                <option key={t.code} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Time Taken (mins)</label>
            <input
              type="number"
              min={1}
              required
              value={form.time_taken_minutes}
              onChange={(e) => setForm({ ...form, time_taken_minutes: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Attempted</label>
            <input
              type="number"
              min={1}
              required
              value={form.attempted}
              onChange={(e) => {
                const att = Number(e.target.value);
                setForm({ ...form, attempted: att, incorrect: Math.max(0, att - form.correct) });
              }}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Correct</label>
            <input
              type="number"
              min={0}
              max={form.attempted}
              required
              value={form.correct}
              onChange={(e) => {
                const cor = Number(e.target.value);
                setForm({ ...form, correct: cor, incorrect: Math.max(0, form.attempted - cor) });
              }}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Incorrect</label>
            <input
              type="number"
              min={0}
              value={form.incorrect}
              onChange={(e) => setForm({ ...form, incorrect: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Unanswered</label>
            <input
              type="number"
              min={0}
              value={form.unanswered}
              onChange={(e) => setForm({ ...form, unanswered: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
            Auto-Calculated Accuracy: {calculatedAccuracy}%
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Save Practice Record
          </button>
        </div>
      </form>

      {/* Subject Accuracy Chart + History Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-sm mb-3">Subject-Wise Accuracy %</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectSummary}>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="Accuracy" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`lg:col-span-2 p-5 rounded-2xl border ${cardClass} overflow-x-auto`}>
          <h3 className="font-bold text-sm mb-3">Recent Practice Logs ({appState.practiceRecords.length})</h3>
          {appState.practiceRecords.length === 0 ? (
            <p className={`text-xs ${subTextClass}`}>No practice logs yet. Add your first set above!</p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className={`border-b ${darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Subject / Topic</th>
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2 pr-3">Accuracy</th>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800">
                {appState.practiceRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{rec.practice_date}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold">{rec.topic}</div>
                      <div className={subTextClass}>{rec.subject}</div>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {rec.correct}/{rec.attempted}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-emerald-600 dark:text-emerald-400">
                      {rec.accuracy_pct}%
                    </td>
                    <td className="py-2.5 pr-3">{rec.time_taken_minutes}m</td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => handleDeleteRecord(rec.id)}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 12. VIEW: MOCK TEST TRACKER & TARGET BENCHMARKING
// ============================================================================
function MockTestTrackerView({ appState, setAppState, cardClass, subTextClass, darkMode, showToast }) {
  const pattern = appState.settings.examPattern;
  const [form, setForm] = useState({
    attempt_number: appState.activeAttempt,
    mock_name: `Full Mock Test ${appState.mockTests.length}`,
    test_date: appState.selectedDate,
    time_taken_minutes: pattern.duration,
    lr_score: 38,
    ar_score: 7,
    qa_score: 20,
    varc_score: 22,
    attempted: 125,
    correct: 87,
    incorrect: 38,
    unanswered: 25,
    strongest_topics: '',
    weakest_topics: '',
    mistakes_made: '',
    topics_to_revise: '',
    action_plan: ''
  });

  const totalScore =
    Number(form.lr_score || 0) +
    Number(form.ar_score || 0) +
    Number(form.qa_score || 0) +
    Number(form.varc_score || 0);

  const handleSaveMock = (e) => {
    e.preventDefault();
    const newMock = {
      id: `mock-${Date.now()}`,
      ...form,
      total_score: totalScore
    };
    setAppState((prev) => ({
      ...prev,
      mockTests: [...prev.mockTests, newMock]
    }));
    showToast(`Saved ${form.mock_name} (Score: ${totalScore}/${pattern.total})!`);
  };

  const handleDeleteMock = (id) => {
    setAppState((prev) => ({
      ...prev,
      mockTests: prev.mockTests.filter((m) => m.id !== id)
    }));
    showToast('Mock test deleted.', 'info');
  };

  const latestMock = appState.mockTests[appState.mockTests.length - 1];
  const targetBenchmark = useMemo(() => {
    if (!latestMock) return null;
    const count = appState.mockTests.length;
    const targets = appState.settings.performanceTargets;
    let activeTarget = targets[1] || { stage: 'End of Week 2', min: 70, max: 85 };
    if (count >= 6) activeTarget = targets[4] || { stage: 'Final Preparation', min: 115, max: 125 };
    else if (count >= 4) activeTarget = targets[3] || { stage: 'Week 5', min: 105, max: 115 };
    else if (count >= 2) activeTarget = targets[2] || { stage: 'End of Week 4', min: 90, max: 105 };

    let status = 'On Track';
    let recommendation = 'Maintain current 3-hour evening rhythm and review all mock errors within 24 hours.';
    if (latestMock.total_score > activeTarget.max) {
      status = 'Ahead of Target';
      recommendation = 'Strong momentum! Push question selection speed to convert more unattempted questions.';
    } else if (latestMock.total_score < activeTarget.min) {
      status = 'Behind Target';
      recommendation = `Focus the next 3 days on your top 3 weakest topics (${latestMock.weakest_topics || 'Puzzles, Arithmetic, RC'}) before taking the next full mock.`;
    }

    return { activeTarget, status, recommendation };
  }, [latestMock, appState.mockTests.length, appState.settings.performanceTargets]);

  const mockTrendData = appState.mockTests.map((m, idx) => ({
    name: `M${idx + 1}`,
    Total: m.total_score,
    LR: m.lr_score,
    QA: m.qa_score,
    VARC: m.varc_score,
    AR: m.ar_score
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Mock Test Tracker & Analysis</h2>
          <p className={`text-sm ${subTextClass}`}>
            Pattern: {pattern.total} Marks ({pattern.LR} LR • {pattern.AR} AR • {pattern.QA} QA • {pattern.VARC} VARC) •{' '}
            {pattern.duration} Mins • {pattern.negativeMarking ? 'Negative Marking' : 'No Negative Marking'}
          </p>
        </div>
      </div>

      {/* Target Comparison Status Banner */}
      {latestMock && targetBenchmark && (
        <div className={`p-5 rounded-2xl border ${cardClass} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                Target Benchmark ({targetBenchmark.activeTarget.stage}: {targetBenchmark.activeTarget.min}–{targetBenchmark.activeTarget.max})
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  targetBenchmark.status === 'Ahead of Target'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : targetBenchmark.status === 'Behind Target'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {targetBenchmark.status}
              </span>
            </div>
            <div className="text-lg font-bold">
              Latest Score: {latestMock.total_score} / {pattern.total} ({latestMock.mock_name})
            </div>
            <p className={`text-xs ${subTextClass}`}>{targetBenchmark.recommendation}</p>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs shrink-0">
            <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
              <div className="font-bold text-indigo-500">{latestMock.lr_score}/{pattern.LR}</div>
              <div className={subTextClass}>LR</div>
            </div>
            <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
              <div className="font-bold text-violet-500">{latestMock.ar_score}/{pattern.AR}</div>
              <div className={subTextClass}>AR</div>
            </div>
            <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
              <div className="font-bold text-emerald-500">{latestMock.qa_score}/{pattern.QA}</div>
              <div className={subTextClass}>QA</div>
            </div>
            <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
              <div className="font-bold text-amber-500">{latestMock.varc_score}/{pattern.VARC}</div>
              <div className={subTextClass}>VARC</div>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      {mockTrendData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={`p-5 rounded-2xl border ${cardClass}`}>
            <h3 className="font-bold text-sm mb-3">Overall Mock Score Progression (/150)</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mockTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 150]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="Total" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`p-5 rounded-2xl border ${cardClass}`}>
            <h3 className="font-bold text-sm mb-3">Section-Wise Score Trend</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 60]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="LR" stroke="#4f46e5" strokeWidth={2} />
                  <Line type="monotone" dataKey="QA" stroke="#10b981" strokeWidth={2} />
                  <Line type="monotone" dataKey="VARC" stroke="#f59e0b" strokeWidth={2} />
                  <Line type="monotone" dataKey="AR" stroke="#8b5cf6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Record New Mock + Analysis Form */}
      <form onSubmit={handleSaveMock} className={`p-5 rounded-2xl border ${cardClass} space-y-4`}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">Record Mock Test & Post-Mock Analysis</h3>
          <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
            Total Score: {totalScore} / {pattern.total}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Mock Name</label>
            <input
              type="text"
              required
              value={form.mock_name}
              onChange={(e) => setForm({ ...form, mock_name: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Attempt</label>
            <select
              value={form.attempt_number}
              onChange={(e) => setForm({ ...form, attempt_number: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <option value={1}>Attempt 1 (Jan 2027)</option>
              <option value={2}>Attempt 2 (Apr 2027)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Date</label>
            <input
              type="date"
              required
              value={form.test_date}
              onChange={(e) => setForm({ ...form, test_date: e.target.value })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Time Taken (mins)</label>
            <input
              type="number"
              min={1}
              max={180}
              value={form.time_taken_minutes}
              onChange={(e) => setForm({ ...form, time_taken_minutes: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Logical Reasoning (/{pattern.LR})</label>
            <input
              type="number"
              min={0}
              max={pattern.LR}
              value={form.lr_score}
              onChange={(e) => setForm({ ...form, lr_score: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Abstract Reasoning (/{pattern.AR})</label>
            <input
              type="number"
              min={0}
              max={pattern.AR}
              value={form.ar_score}
              onChange={(e) => setForm({ ...form, ar_score: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Quantitative Aptitude (/{pattern.QA})</label>
            <input
              type="number"
              min={0}
              max={pattern.QA}
              value={form.qa_score}
              onChange={(e) => setForm({ ...form, qa_score: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">English / VARC (/{pattern.VARC})</label>
            <input
              type="number"
              min={0}
              max={pattern.VARC}
              value={form.varc_score}
              onChange={(e) => setForm({ ...form, varc_score: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Questions Attempted</label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.attempted}
              onChange={(e) => setForm({ ...form, attempted: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Correct Answers</label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.correct}
              onChange={(e) => setForm({ ...form, correct: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Incorrect Answers</label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.incorrect}
              onChange={(e) => setForm({ ...form, incorrect: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Unanswered</label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.unanswered}
              onChange={(e) => setForm({ ...form, unanswered: Number(e.target.value) })}
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2">
          <div>
            <label className="block font-semibold mb-1">Three Strongest Topics</label>
            <input
              type="text"
              value={form.strongest_topics}
              onChange={(e) => setForm({ ...form, strongest_topics: e.target.value })}
              placeholder="e.g., Syllogisms, Figure Series, Simplification"
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Three Weakest Topics</label>
            <input
              type="text"
              value={form.weakest_topics}
              onChange={(e) => setForm({ ...form, weakest_topics: e.target.value })}
              placeholder="e.g., Floor Puzzles, Probability, Para Jumbles"
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Mistakes Made</label>
            <input
              type="text"
              value={form.mistakes_made}
              onChange={(e) => setForm({ ...form, mistakes_made: e.target.value })}
              placeholder="e.g., Over-spent 12m on one DI set; misread 'NOT' in LR"
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Action Plan Before Next Mock</label>
            <input
              type="text"
              value={form.action_plan}
              onChange={(e) => setForm({ ...form, action_plan: e.target.value })}
              placeholder="e.g., Practice 3 timed puzzles/day & revise percentages"
              className={`w-full px-3 py-2 rounded-xl border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
        >
          Save Mock Test & Analysis
        </button>
      </form>

      {/* Recorded Mocks List */}
      <div className="space-y-3">
        {appState.mockTests.map((m) => (
          <div key={m.id} className={`p-5 rounded-2xl border ${cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="text-xs font-bold text-indigo-500">
                  Attempt {m.attempt_number} • {m.test_date} • {m.time_taken_minutes} mins
                </span>
                <h4 className="text-lg font-bold">{m.mock_name}</h4>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {m.total_score} / {pattern.total}
                </span>
                <button
                  onClick={() => handleDeleteMock(m.id)}
                  className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-3">
              <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                <strong>LR:</strong> {m.lr_score}/{pattern.LR}
              </div>
              <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                <strong>AR:</strong> {m.ar_score}/{pattern.AR}
              </div>
              <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                <strong>QA:</strong> {m.qa_score}/{pattern.QA}
              </div>
              <div className={`p-2 rounded-lg ${darkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                <strong>VARC:</strong> {m.varc_score}/{pattern.VARC}
              </div>
            </div>

            {(m.weakest_topics || m.action_plan) && (
              <div className={`text-xs space-y-1 pt-2 border-t ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
                {m.strongest_topics && (
                  <div>
                    <strong className="text-emerald-500">Strongest:</strong> {m.strongest_topics}
                  </div>
                )}
                {m.weakest_topics && (
                  <div>
                    <strong className="text-amber-500">Weakest:</strong> {m.weakest_topics}
                  </div>
                )}
                {m.mistakes_made && (
                  <div>
                    <strong>Mistakes:</strong> {m.mistakes_made}
                  </div>
                )}
                {m.action_plan && (
                  <div>
                    <strong className="text-indigo-500">Action Plan:</strong> {m.action_plan}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 13. VIEW: REVISION PLANNER (SPACED REPETITION ENGINE)
// ============================================================================
function RevisionPlannerView({
  appState,
  setAppState,
  onCompleteRevision,
  cardClass,
  subTextClass,
  darkMode,
  showToast
}) {
  const [section, setSection] = useState('Logical Reasoning');
  const [topicName, setTopicName] = useState('');

  const handleManualSchedule = (e) => {
    e.preventDefault();
    if (!topicName.trim()) return;
    const intervals = appState.settings.revisionIntervals || [1, 3, 7, 14];
    const created = intervals.map((days, idx) => ({
      id: `rev-man-${Date.now()}-${idx}`,
      section,
      topic_name: topicName.trim(),
      revision_round: idx + 1,
      interval_days: days,
      due_date: addDaysStr(appState.selectedDate, days),
      status: 'Pending',
      completed_date: ''
    }));
    setAppState((prev) => ({
      ...prev,
      revisions: [...created, ...prev.revisions]
    }));
    setTopicName('');
    showToast(`Scheduled 4 spaced revisions (+${intervals.join('d, +')}d)!`);
  };

  const pendingRevs = appState.revisions
    .filter((r) => r.status === 'Pending')
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const completedRevs = appState.revisions.filter((r) => r.status === 'Completed');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Spaced-Repetition Revision Planner</h2>
        <p className={`text-sm ${subTextClass}`}>
          Default intervals: +{(appState.settings.revisionIntervals || [1, 3, 7, 14]).join('d, +')}d (editable in Settings).
        </p>
      </div>

      <form onSubmit={handleManualSchedule} className={`p-4 rounded-2xl border ${cardClass} flex flex-wrap items-end gap-3 text-xs`}>
        <div>
          <label className="block font-semibold mb-1">Section</label>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className={`px-3 py-2 rounded-xl border ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <option>Logical Reasoning</option>
            <option>Abstract Reasoning</option>
            <option>Quantitative Aptitude</option>
            <option>Verbal Ability & RC</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block font-semibold mb-1">Topic Name</label>
          <input
            type="text"
            required
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            placeholder="e.g., Circular Seating Arrangements"
            className={`w-full px-3 py-2 rounded-xl border ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
        >
          Schedule 4-Round Revision
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-base mb-3">Pending Revisions ({pendingRevs.length})</h3>
          {pendingRevs.length === 0 ? (
            <p className={`text-xs ${subTextClass}`}>No pending revisions. Complete syllabus topics to populate.</p>
          ) : (
            <div className="space-y-2.5">
              {pendingRevs.map((rev) => {
                const isDue = rev.due_date <= appState.selectedDate;
                return (
                  <div
                    key={rev.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      isDue
                        ? darkMode
                          ? 'bg-amber-950/20 border-amber-800/60'
                          : 'bg-amber-50 border-amber-200'
                        : darkMode
                        ? 'bg-slate-800/50 border-slate-700'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="font-bold">{rev.topic_name}</div>
                      <div className={subTextClass}>
                        {rev.section} • Round {rev.revision_round} (+{rev.interval_days}d) • Due:{' '}
                        <strong className={isDue ? 'text-amber-600 dark:text-amber-400' : ''}>
                          {rev.due_date}
                        </strong>
                      </div>
                    </div>
                    <button
                      onClick={() => onCompleteRevision(rev.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 shrink-0"
                    >
                      Mark Completed
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-base mb-3">Completed Revisions ({completedRevs.length})</h3>
          {completedRevs.length === 0 ? (
            <p className={`text-xs ${subTextClass}`}>Completed revision cycles will appear here.</p>
          ) : (
            <div className="space-y-2">
              {completedRevs.map((rev) => (
                <div
                  key={rev.id}
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                    darkMode ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-semibold line-through opacity-75">{rev.topic_name}</div>
                    <div className={subTextClass}>
                      Round {rev.revision_round} • Completed on {rev.completed_date}
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 14. VIEW: PERFORMANCE ANALYTICS & ATTEMPT COMPARISON
// ============================================================================
function AnalyticsView({ appState, metrics, cardClass, subTextClass, darkMode }) {
  const attemptComparison = useMemo(() => {
    const a1Mocks = appState.mockTests.filter((m) => m.attempt_number === 1);
    const a2Mocks = appState.mockTests.filter((m) => m.attempt_number === 2);

    const avg = (arr, key) =>
      arr.length > 0 ? Math.round(arr.reduce((a, b) => a + Number(b[key] || 0), 0) / arr.length) : 0;

    return [
      { metric: 'Avg Total (/150)', Attempt1: avg(a1Mocks, 'total_score'), Attempt2: avg(a2Mocks, 'total_score') },
      { metric: 'Avg LR (/60)', Attempt1: avg(a1Mocks, 'lr_score'), Attempt2: avg(a2Mocks, 'lr_score') },
      { metric: 'Avg QA (/40)', Attempt1: avg(a1Mocks, 'qa_score'), Attempt2: avg(a2Mocks, 'qa_score') },
      { metric: 'Avg VARC (/40)', Attempt1: avg(a1Mocks, 'varc_score'), Attempt2: avg(a2Mocks, 'varc_score') },
      { metric: 'Avg AR (/10)', Attempt1: avg(a1Mocks, 'ar_score'), Attempt2: avg(a2Mocks, 'ar_score') }
    ];
  }, [appState.mockTests]);

  const radarData = useMemo(() => {
    const sections = ['Logical Reasoning', 'Abstract Reasoning', 'Quantitative Aptitude', 'Verbal Ability & RC'];
    return sections.map((sec) => {
      const items = appState.syllabus.filter((s) => s.section === sec);
      const avgConf =
        items.length > 0
          ? Math.round((items.reduce((a, b) => a + (b.confidence || 1), 0) / (items.length * 5)) * 100)
          : 0;
      const donePct =
        items.length > 0
          ? Math.round((items.filter((s) => s.status === 'Completed').length / items.length) * 100)
          : 0;
      return {
        subject: sec === 'Verbal Ability & RC' ? 'VARC' : sec.split(' ')[0],
        Confidence: avgConf,
        Completion: donePct
      };
    });
  }, [appState.syllabus]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Performance Analytics</h2>
        <p className={`text-sm ${subTextClass}`}>
          Section mastery, confidence radar, and Attempt 1 (Jan) vs Attempt 2 (Apr) comparison.
        </p>
      </div>

      {/* Milestone Targets Table */}
      <div className={`p-5 rounded-2xl border ${cardClass}`}>
        <h3 className="font-bold text-base mb-3">Personal Score Progression Targets (Editable in Settings)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {appState.settings.performanceTargets.map((t) => (
            <div
              key={t.id}
              className={`p-3.5 rounded-xl border ${
                darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="font-bold text-indigo-600 dark:text-indigo-400">{t.stage}</div>
              <div className="text-lg font-extrabold mt-1">
                {t.min === 0 && t.max === 0 ? 'Baseline' : `${t.min} – ${t.max}`}
              </div>
              <div className={`mt-1 ${subTextClass}`}>{t.note}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-sm mb-3">Attempt 1 vs Attempt 2 Average Score Comparison</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attemptComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Attempt1" name="Attempt 1 (Jan)" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Attempt2" name="Attempt 2 (Apr)" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <h3 className="font-bold text-sm mb-3">Section Readiness Radar (Completion % vs Confidence %)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke={darkMode ? '#334155' : '#cbd5e1'} />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name="Completion %" dataKey="Completion" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.35} />
                <Radar name="Confidence %" dataKey="Confidence" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 15. VIEW: SETTINGS, BACKUP/RESTORE, CSV EXPORT & SUPABASE/NETLIFY SETUP
// ============================================================================
function SettingsAndSetupView({ appState, setAppState, cardClass, subTextClass, darkMode, showToast }) {
  const [copiedKey, setCopiedKey] = useState('');
  const fileInputRef = useRef(null);

  const updateSettings = (updates) => {
    setAppState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...updates }
    }));
  };

  const handleCopyText = (key, text) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedKey(key);
        showToast(`Copied ${key} to clipboard!`);
        setTimeout(() => setCopiedKey(''), 2500);
      }).catch(() => fallbackCopy(key, text));
    } else {
      fallbackCopy(key, text);
    }
  };

  const fallbackCopy = (key, text) => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedKey(key);
      showToast(`Copied ${key} to clipboard!`);
      setTimeout(() => setCopiedKey(''), 2500);
    } catch {
      showToast('Unable to auto-copy; please use the Download button.', 'warning');
    }
  };

  const downloadFile = (filename, content, mime = 'text/plain') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportStudyCSV = () => {
    const rows = [
      ['Date', 'Attempt', 'Week', 'Phase', 'LR Topic', 'QA Topic', 'VARC Topic', 'AR Topic', 'Status']
    ];
    appState.schedule.forEach((s) => {
      rows.push([
        s.scheduled_date,
        s.attempt_number,
        `"${s.week_label}"`,
        `"${s.phase_label}"`,
        `"${s.lr_topic}"`,
        `"${s.qa_topic}"`,
        `"${s.varc_topic}"`,
        `"${s.ar_topic}"`,
        s.status
      ]);
    });
    downloadFile('mba_cet_2027_study_schedule.csv', rows.map((r) => r.join(',')).join('\n'), 'text/csv');
    showToast('Exported complete study schedule to CSV!');
  };

  const exportJsonBackup = () => {
    downloadFile(
      `mbacet2027_backup_${appState.selectedDate}.json`,
      JSON.stringify(appState, null, 2),
      'application/json'
    );
    showToast('Downloaded full JSON backup!');
  };

  const handleRestoreJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.settings && parsed.schedule) {
          setAppState(parsed);
          showToast('Study data restored successfully!');
        } else {
          showToast('Invalid backup file format.', 'error');
        }
      } catch {
        showToast('Could not parse JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      showToast('Browser notifications are not supported on this device.', 'warning');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('MBA CET 2027 – Study Planner', {
        body: `Evening study reminder active for ${appState.settings.studyStartTime}!`
      });
      showToast('Browser reminders enabled!');
    } else {
      showToast('Notification permission denied.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Settings, Data Export & Cloud Setup</h2>
          <p className={`text-sm ${subTextClass}`}>
            Customize tentative exam dates, work hours, exam pattern, revision intervals, and Supabase/Netlify deployment.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={requestNotificationPermission}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Bell className="w-3.5 h-3.5" /> Enable Reminders
          </button>
          <button
            onClick={exportStudyCSV}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={exportJsonBackup}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Backup JSON
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Restore JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleRestoreJson}
            className="hidden"
          />
        </div>
      </div>

      {/* Personal Profile, Work Schedule & Tentative Exam Dates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`p-5 rounded-2xl border ${cardClass} space-y-4`}>
          <h3 className="font-bold text-base">Personal & Tentative Exam Dates</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Your Name</label>
              <input
                type="text"
                value={appState.settings.studentName}
                onChange={(e) => updateSettings({ studentName: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Evening Study Start Time</label>
              <input
                type="time"
                value={appState.settings.studyStartTime}
                onChange={(e) => updateSettings({ studyStartTime: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Office Start Time</label>
              <input
                type="time"
                value={appState.settings.workStart}
                onChange={(e) => updateSettings({ workStart: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Office End Time</label>
              <input
                type="time"
                value={appState.settings.workEnd}
                onChange={(e) => updateSettings({ workEnd: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Attempt 1 Window Start (Tentative)</label>
              <input
                type="date"
                value={appState.settings.attempt1WindowStart}
                onChange={(e) => updateSettings({ attempt1WindowStart: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Attempt 1 Confirmed Exam Date</label>
              <input
                type="date"
                value={appState.settings.attempt1ConfirmedDate}
                onChange={(e) => updateSettings({ attempt1ConfirmedDate: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Attempt 2 Window Start (Tentative)</label>
              <input
                type="date"
                value={appState.settings.attempt2WindowStart}
                onChange={(e) => updateSettings({ attempt2WindowStart: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Attempt 2 Confirmed Exam Date</label>
              <input
                type="date"
                value={appState.settings.attempt2ConfirmedDate}
                onChange={(e) => updateSettings({ attempt2ConfirmedDate: e.target.value })}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Exam Pattern & Spaced Revision Intervals */}
        <div className={`p-5 rounded-2xl border ${cardClass} space-y-4`}>
          <h3 className="font-bold text-base">MAH MBA CET Pattern & Revision Intervals</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {['LR', 'AR', 'QA', 'VARC'].map((sec) => (
              <div key={sec}>
                <label className="block font-semibold mb-1">{sec} Marks</label>
                <input
                  type="number"
                  value={appState.settings.examPattern[sec]}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    const nextPattern = { ...appState.settings.examPattern, [sec]: val };
                    nextPattern.total = nextPattern.LR + nextPattern.AR + nextPattern.QA + nextPattern.VARC;
                    updateSettings({ examPattern: nextPattern });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Exam Duration (mins)</label>
              <input
                type="number"
                value={appState.settings.examPattern.duration}
                onChange={(e) =>
                  updateSettings({
                    examPattern: { ...appState.settings.examPattern, duration: Number(e.target.value) || 120 }
                  })
                }
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Revision Intervals (Days, comma-separated)</label>
              <input
                type="text"
                value={(appState.settings.revisionIntervals || [1, 3, 7, 14]).join(', ')}
                onChange={(e) => {
                  const nums = e.target.value
                    .split(',')
                    .map((n) => parseInt(n.trim(), 10))
                    .filter((n) => !isNaN(n) && n > 0);
                  if (nums.length > 0) updateSettings({ revisionIntervals: nums });
                }}
                className={`w-full px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
          </div>

          {/* Supabase Live Connection Credentials */}
          <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 space-y-2 text-xs">
            <div className="font-bold text-indigo-600 dark:text-indigo-400">
              Supabase Cloud Database Connection (Optional for Multi-Device Sync)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={appState.settings.supabaseUrl}
                onChange={(e) => updateSettings({ supabaseUrl: e.target.value })}
                placeholder="VITE_SUPABASE_URL (https://xxx.supabase.co)"
                className={`px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
              <input
                type="password"
                value={appState.settings.supabaseAnonKey}
                onChange={(e) => updateSettings({ supabaseAnonKey: e.target.value })}
                placeholder="VITE_SUPABASE_ANON_KEY"
                className={`px-3 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Downloadable / Copyable SQL Schema, .env.example, and README.md */}
      <div className={`p-5 rounded-2xl border ${cardClass} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-base">Supabase SQL Schema, .env.example & Deployment Guide</h3>
            <p className={`text-xs ${subTextClass}`}>
              One-click download or copy for Supabase PostgreSQL RLS setup, GitHub, and Netlify hosting.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => downloadFile('schema.sql', SUPABASE_SQL_SCHEMA, 'application/sql')}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-semibold"
            >
              Download schema.sql
            </button>
            <button
              onClick={() => handleCopyText('SQL Schema', SUPABASE_SQL_SCHEMA)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1"
            >
              {copiedKey === 'SQL Schema' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              Copy SQL
            </button>
            <button
              onClick={() => downloadFile('.env.example', ENV_EXAMPLE_CONTENT)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold"
            >
              Download .env.example
            </button>
            <button
              onClick={() => downloadFile('README.md', README_CONTENT, 'text/markdown')}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold"
            >
              Download README.md
            </button>
          </div>
        </div>

        <pre
          className={`p-4 rounded-xl text-[11px] font-mono overflow-x-auto max-h-64 ${
            darkMode ? 'bg-slate-950 text-slate-300 border border-slate-800' : 'bg-slate-900 text-slate-100'
          }`}
        >
          {SUPABASE_SQL_SCHEMA}
        </pre>
      </div>
    </div>
  );
}

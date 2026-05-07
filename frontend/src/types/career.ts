export interface DirectionDetail {
  code: string;
  label: string;
  match_percent: number;
  reasoning: string;
}

export interface CareerResult {
  id?: string;
  directions: DirectionDetail[];
  summary_for_user: string;
  warnings: string[];
  extracted_interests?: string[];
  clarifying_questions?: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CareerTestAnswers {
  interests: string[];
  strengths: string[];
  favoriteSubjects: string[];
  personality: string;
}

export interface CareerSessionCreate {
  source: 'TEST' | 'TEXT';
  directions: DirectionDetail[];
  selected: string;
  motivationDraft?: string | null;
}

export interface CareerSessionResponse {
  sessionId: string;
  expiresAt: string;
}
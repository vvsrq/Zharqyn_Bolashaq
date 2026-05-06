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
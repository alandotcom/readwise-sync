export interface ReaderDocument {
  id: string;
  url: string;
  source_url: string;
  title: string;
  author: string;
  source: string;
  category: string;
  location: string;
  tags: Record<string, any>;
  site_name: string;
  word_count: number;
  created_at: string;
  updated_at: string;
  published_date: string | null;
  summary: string;
  notes: string;
  parent_id: string | null;
  reading_progress: number;
  saved_at: string;
  html_content?: string;
}

export interface V2Highlight {
  id: number;
  text: string;
  note: string;
  location: number;
  location_type: string;
  highlighted_at: string;
  url: string | null;
  color: string;
  tags: Array<{ name: string }>;
}

export interface V2BookExport {
  user_book_id: number;
  title: string;
  author: string;
  readable_title: string;
  source: string;
  source_url: string;
  unique_url: string;
  category: string;
  document_note: string;
  highlights: V2Highlight[];
}

export interface SearchResult {
  id: string;
  title: string;
  author: string;
  cover?: string;
  latestChapter: string;
  url: string;
}

export interface ChapterItem {
  id: string;
  title: string;
  url: string;
}

export interface BookData {
  title: string;
  author: string;
  cover?: string;
  intro: string;
  url: string;
  chapters: ChapterItem[];
}

export interface ChapterData {
  title: string;
  bookTitle: string;
  content: string[];
  prevUrl: string | null;
  nextUrl: string | null;
  tocUrl: string | null;
  url: string;
}

import type { PracticeKind } from '@/content/practiceIndex';

export const GENRE_ES: Record<string, string> = {
  story: 'Story',
  email: 'Email',
  article: 'Article',
  news: 'News',
  biography: 'Biography',
  blog: 'Blog',
  review: 'Review',
  interview: 'Interview',
  notice: 'Notice',
  guide: 'Guide',
  opinion: 'Opinion',
  science: 'Science',
  report: 'Report',
  essay: 'Essay',
  ad: 'Announcement',
  profile: 'Profile',
  message: 'Message',
  diary: 'Diary',
  letter: 'Letter',
};

export const KIND_ES: Record<string, string> = {
  dialogue: 'Dialogue',
  conversation: 'Conversation',
  monologue: 'Monologue',
  voicemail: 'Voice message',
  announcement: 'Announcement',
  interview: 'Interview',
  podcast: 'Podcast',
  'phone-call': 'Phone call',
  news: 'News',
  'radio-report': 'Report',
  instructions: 'Instructions',
  lecture: 'Class',
  debate: 'Debate',
  tour: 'Guided tour',
  seminar: 'Seminar',
};

export const typeLabel = (kind: PracticeKind, type: string) => (kind === 'reading' ? GENRE_ES[type] : KIND_ES[type]) ?? type.charAt(0).toUpperCase() + type.slice(1);

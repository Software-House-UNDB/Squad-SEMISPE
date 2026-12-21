import type { Idea, IdeaCategory, IdeaStatus } from './idea.model';

export interface IdeaProponent {
  id: number;
  name: string;
  institution: string | null;
  email: string;
  phone: string | null;
}

export interface IdeaReview {
  id: number;
  fromStatus: IdeaStatus;
  toStatus: IdeaStatus;
  note: string | null;
  reviewerId: number | null;
  reviewerName: string;
  createdAt: string;
}

export type AdminIdeaSummary = Pick<
  Idea,
  'id' | 'title' | 'category' | 'status' | 'createdAt' | 'updatedAt'
> & {
  author: Pick<IdeaProponent, 'id' | 'name'> | null;
};
export interface AdminIdea extends Idea {
  author: IdeaProponent | null;
  reviews: IdeaReview[];
}
export interface AdminIdeaPage {
  items: AdminIdeaSummary[];
  total: number;
  page: number;
  limit: number;
}
export interface AdminIdeaFilters {
  search: string;
  category: IdeaCategory | 'all';
  status: IdeaStatus | 'all';
  page: number;
}
export interface IdeaReviewInput {
  status: IdeaStatus;
  expectedStatus: IdeaStatus;
  note: string | null;
}
